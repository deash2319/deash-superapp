'use client'

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ErrorState, LoadingState } from '@/lib/ui/states'
import { toast } from '@/lib/ui/toast'
import { useToday } from '@/lib/ui/use-today.hook'
import {
  fromLocalDateTime,
  monthLabel,
  monthOf,
  monthOfDay,
  toDayKey,
} from '../../domain/money-month.entity'
import type { SharedExpenseDraft } from '../../domain/money-shared-expense-draft.entity'
import type { SharedExpense } from '../../domain/money-shared-expense.entity'
import type { MoneyError } from '../../domain/money.constants'
import {
  createDatabaseMoneyContainer,
  createMockMoneyContainer,
  type MoneyContainer,
  type MoneyMockStart,
  type MoneyOverview,
  type MoneyServerActions,
  type MoneyStart,
  type ReceiptReader,
} from '../../server/money.container'
import { useBillQueue } from '../hooks/use-money-bill-queue.hook'
import { useLoadMoneyRates } from '../hooks/use-money-rates.hook'
import { useMoneyReads } from '../hooks/use-money-reads.hook'
import { useMoneySortingReads } from '../hooks/use-money-sorting-reads.hook'
import { MoneyStoreContext, type MoneyRun } from '../hooks/use-money-store.hook'

/** Errors that mean the other person changed something this screen has not read yet. */
const IS_BEHIND: readonly MoneyError[] = ['changed-meanwhile', 'not-found', 'has-small-categories']

export const ERROR_COPY: Record<MoneyError, string> = {
  'not-found': 'That entry is gone. Try again.',
  'invalid-input': 'Something in that entry does not look right.',
  'not-yours': 'That belongs to someone else.',
  'empty-statement': 'That statement has no charges in it.',
  'unreadable-statement': 'That file does not look like a bank or card statement.',
  'nothing-to-settle': 'There is nothing to settle up.',
  'unreadable-receipt': 'Could not read that receipt. Try a clearer photo, or type the items in.',
  'name-taken': 'There is a category with that name already.',
  'has-small-categories': 'Move or delete the small categories in it first.',
  'changed-meanwhile': 'That changed since you opened it. Check it, then try again.',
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
  /**
   * The first screen, read on the server with `actions` (ADR-0015). Given: Money opens on it at
   * once, with no load from the browser. Null or left out: the browser loads it as before.
   */
  initial?: MoneyStart | null
}

/** The overview on screen, and the container it came from, so a restart loads again. */
type Loaded = {
  data: MoneyOverview | null
  failed: boolean
  from?: MoneyContainer
  /** The day it was read for: the tips and pots depend on it. */
  day?: string
}

/** With the database but no receipt reader given, reading a receipt says it is not set up. */
const NO_BILLS: readonly SharedExpense[] = []
const NO_READER: ReceiptReader = async () => ({ ok: false, error: 'ai-unavailable' })

/** What to say about a bill that could not be saved in the background. */
export const refusedLine = (
  { description, spentOn }: SharedExpenseDraft,
  error: MoneyError,
  today: Date,
) => {
  const name = `“${description}”`
  if (error === 'not-found') return `${name} was deleted, so your change to it was not saved.`
  const when = monthLabel(monthOfDay(spentOn), today)
  if (error === 'changed-meanwhile') {
    return `You both changed ${name}. Open it in Record, ${when}, to choose.`
  }
  return `${name} is not saved. Open it in Record, ${when}, to try again.`
}

/** Holds Money's data for every screen and runs the use cases that change it. */
export const MoneyStore = ({
  start,
  children,
  today: fixedToday,
  reader,
  actions,
  initial,
}: MoneyStoreProps) => {
  // The server only reads with the database, so a sample store never starts from `initial`.
  const served = actions ? initial : null
  const [servedToday] = useState(() => (served ? fromLocalDateTime(served.today) : null))
  const today = useToday(servedToday ?? fixedToday, fixedToday !== undefined)
  const day = toDayKey(today)
  const thisMonth = monthOf(today)
  // The sample data is made for the day it was opened on; a new day must not start it again.
  const [firstToday] = useState(today)
  const build = useCallback(
    (from: MoneyMockStart) =>
      actions
        ? createDatabaseMoneyContainer(actions, reader ?? NO_READER)
        : createMockMoneyContainer(from, firstToday, reader),
    [actions, reader, firstToday],
  )
  const [app, setApp] = useState(() => build(start))
  // Null follows the calendar, so a new month opens by itself; a month picked by hand stays.
  const [pickedMonth, setPickedMonth] = useState<string | null>(() => {
    const opened = served?.overview.month
    return opened && opened !== thisMonth ? opened : null
  })
  const month = pickedMonth ?? thisMonth
  const setMonth = useCallback(
    (next: string) => setPickedMonth(next === thisMonth ? null : next),
    [thisMonth],
  )
  const [loaded, setLoaded] = useState<Loaded>(() => ({
    data: served?.overview ?? null,
    failed: false,
    from: served ? app : undefined,
    day,
  }))
  const [attempt, setAttempt] = useState(0)
  // The container that has had its starter categories checked; a new one (restart) checks again.
  // The server's read already added them.
  const [preparedApp, setPreparedApp] = useState<typeof app | null>(() => (served ? app : null))
  const isFresh = loaded.from === app && loaded.data?.month === month && loaded.day === day

  const show = useCallback(
    (data: MoneyOverview) => setLoaded({ data, failed: false, from: app, day }),
    [app, day],
  )
  const refresh = useMoneyReads({ app, month, today, day, show })
  useLoadMoneyRates(day, actions !== undefined)
  useMoneySortingReads(loaded.data?.us.expenses ?? NO_BILLS, refresh)
  const userId = loaded.data?.people.me.id ?? null
  // Wherever in Money the person is by then.
  const sayRefused = useCallback(
    (draft: SharedExpenseDraft, error: MoneyError) =>
      void toast.error(refusedLine(draft, error, today)),
    [today],
  )
  const bills = useBillQueue(app, { userId, onSaved: refresh, onRefused: sayRefused })

  useEffect(() => {
    let isCurrent = true
    const failed = (error: unknown) => {
      console.error('money: could not load', error instanceof Error ? error.message : error)
      if (isCurrent) setLoaded({ data: null, failed: true })
    }
    // Already showing this month and day for this container (from the server, or after a save).
    if (preparedApp === app && isFresh) return
    if (preparedApp !== app) {
      // A person's first visit gives them starter categories; after that this adds nothing.
      app.addStarterCategories().then((prepared) => {
        if (!prepared.ok) return failed(new Error(prepared.error))
        if (isCurrent) setPreparedApp(app)
      }, failed)
    } else {
      void refresh().then((didRead) => {
        if (!didRead && isCurrent) setLoaded({ data: null, failed: true })
      })
    }
    return () => {
      isCurrent = false
    }
  }, [app, preparedApp, month, isFresh, day, attempt, refresh])

  const store = useMemo(() => {
    const { data } = loaded
    if (!data) return null
    const run: MoneyRun = async (action, success, { isReading } = { isReading: false }) => {
      let result: Awaited<ReturnType<typeof action>>
      try {
        result = await action(app)
      } catch (error) {
        // Unexpected: the network dropped or the database said no. Nothing was saved.
        console.error('money: action failed', error instanceof Error ? error.message : error)
        if (!isReading) toast.error(ERROR_COPY['save-failed'])
        return { ok: false, error: 'save-failed' }
      }
      if (isReading) return result
      if (!result.ok) {
        toast.error(ERROR_COPY[result.error])
        // This screen is behind the database, so show what is there now.
        if (IS_BEHIND.includes(result.error)) await refresh()
        return result
      }
      await refresh()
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
    return { ...bills, data, month, thisMonth, today, setMonth, run, isSample, restart }
  }, [actions, app, bills, build, loaded, month, refresh, setMonth, thisMonth, today])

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
