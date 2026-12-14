'use client'

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ErrorState, LoadingState } from '@/lib/ui/states'
import { toast } from '@/lib/ui/toast'
import { monthOf } from '../../domain/money-month.entity'
import type { MoneyError } from '../../domain/money.constants'
import {
  createDatabaseMoneyContainer,
  createMockMoneyContainer,
  type MoneyMockStart,
  type MoneyOverview,
  type MoneyServerActions,
  type ReceiptReader,
} from '../../server/money.container'
import { MoneyStoreContext, type MoneyRun } from '../hooks/use-money-store.hook'

export const ERROR_COPY: Record<MoneyError, string> = {
  'not-found': 'That entry is gone. Try again.',
  'invalid-input': 'Something in that entry does not look right.',
  'not-yours': 'That belongs to someone else.',
  'empty-statement': 'That statement has no charges in it.',
  'unreadable-statement': 'That file does not look like a bank or card statement.',
  'nothing-to-settle': 'There is nothing to settle up.',
  'unreadable-receipt': 'Could not read that receipt. Try a clearer photo, or type the items in.',
  'ai-unavailable': 'Receipt reading is not set up yet. Type the items in for now.',
  'ai-busy': 'Receipt reading is busy. Try again in a minute, or type the items in.',
  'signed-out': 'Sign in again to keep using Money.',
  'save-failed': 'That did not save. Check your connection and try again.',
}

type MoneyStoreProps = {
  start: MoneyMockStart
  children: ReactNode
  today?: Date
  /** Reads receipt photos for Split; the sample reader when left out. */
  reader?: ReceiptReader
  /**
   * The server actions that reach Supabase. Given: Money reads and writes the database, and
   * `start` is ignored. Left out: it runs on sample data held in this browser (ADR-0007).
   */
  actions?: MoneyServerActions
}

type Loaded = { data: MoneyOverview | null; failed: boolean }

/** With the database but no receipt reader given, reading a receipt says it is not set up. */
const NO_READER: ReceiptReader = async () => ({ ok: false, error: 'ai-unavailable' })

/** Holds Money's data for every screen and runs the use cases that change it. */
export const MoneyStore = ({
  start,
  children,
  today: fixedToday,
  reader,
  actions,
}: MoneyStoreProps) => {
  const [today] = useState(() => fixedToday ?? new Date())
  const thisMonth = monthOf(today)
  const build = useCallback(
    (from: MoneyMockStart) =>
      actions
        ? createDatabaseMoneyContainer(actions, reader ?? NO_READER)
        : createMockMoneyContainer(from, today, reader),
    [actions, reader, today],
  )
  const [app, setApp] = useState(() => build(start))
  const [month, setMonth] = useState(thisMonth)
  const [loaded, setLoaded] = useState<Loaded>({ data: null, failed: false })
  const [attempt, setAttempt] = useState(0)
  // The container that has had its starter categories checked; a new one (restart) checks again.
  const [preparedApp, setPreparedApp] = useState<typeof app | null>(null)

  useEffect(() => {
    let isCurrent = true
    const failed = (error: unknown) => {
      console.error('money: could not load', error instanceof Error ? error.message : error)
      if (isCurrent) setLoaded({ data: null, failed: true })
    }
    if (preparedApp !== app) {
      // A person's first visit gives them starter categories; after that this adds nothing.
      app.addStarterCategories().then((prepared) => {
        if (!prepared.ok) return failed(new Error(prepared.error))
        if (isCurrent) setPreparedApp(app)
      }, failed)
    } else {
      app.getOverview({ month, today }).then((overview) => {
        if (isCurrent) setLoaded({ data: overview, failed: false })
      }, failed)
    }
    return () => {
      isCurrent = false
    }
  }, [app, preparedApp, month, today, attempt])

  const store = useMemo(() => {
    const { data } = loaded
    if (!data) return null
    const run: MoneyRun = async (action, success) => {
      let result: Awaited<ReturnType<typeof action>>
      try {
        result = await action(app)
      } catch (error) {
        // Unexpected: the network dropped or the database said no. Nothing was saved.
        console.error('money: action failed', error instanceof Error ? error.message : error)
        toast.error(ERROR_COPY['save-failed'])
        return { ok: false, error: 'save-failed' }
      }
      if (!result.ok) {
        toast.error(ERROR_COPY[result.error])
        return result
      }
      try {
        setLoaded({ data: await app.getOverview({ month, today }), failed: false })
      } catch (error) {
        // It saved; only the refresh failed, so the next change or a reload shows it.
        console.error('money: refresh failed', error instanceof Error ? error.message : error)
      }
      const message = typeof success === 'function' ? success(result.value) : success
      if (message) toast(message)
      return result
    }
    const isSample = !actions
    const restart = (next: MoneyMockStart) => {
      if (!isSample) return
      setMonth(thisMonth)
      setApp(build(next))
    }
    return { data, month, thisMonth, today, setMonth, run, isSample, restart }
  }, [actions, app, build, loaded, month, thisMonth, today])

  if (!store && loaded.failed) {
    return (
      <ErrorState
        message="Money could not load. Check your connection and try again."
        onRetry={() => {
          setLoaded({ data: null, failed: false })
          setAttempt((count) => count + 1)
        }}
      />
    )
  }
  if (!store) return <LoadingState />
  return <MoneyStoreContext.Provider value={store}>{children}</MoneyStoreContext.Provider>
}
