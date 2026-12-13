'use client'

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { LoadingState } from '@/lib/ui/states'
import { toast } from '@/lib/ui/toast'
import { monthOf } from '../../domain/money-month.entity'
import type { MoneyError } from '../../domain/money.constants'
import {
  createMockMoneyContainer,
  type MoneyMockStart,
  type MoneyOverview,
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
  'signed-out': 'Sign in again to read receipts.',
}

type MoneyStoreProps = {
  start: MoneyMockStart
  children: ReactNode
  today?: Date
  /** Reads receipt photos for Split; the sample reader when left out. */
  reader?: ReceiptReader
}

/** Holds Money's data for every screen and runs the use cases that change it. */
export const MoneyStore = ({ start, children, today: fixedToday, reader }: MoneyStoreProps) => {
  const [today] = useState(() => fixedToday ?? new Date())
  const thisMonth = monthOf(today)
  const [app, setApp] = useState(() => createMockMoneyContainer(start, today, reader))
  const [month, setMonth] = useState(thisMonth)
  const [data, setData] = useState<MoneyOverview | null>(null)

  useEffect(() => {
    let isCurrent = true
    void app.getOverview({ month, today }).then((overview) => {
      if (isCurrent) setData(overview)
    })
    return () => {
      isCurrent = false
    }
  }, [app, month, today])

  const store = useMemo(() => {
    if (!data) return null
    const run: MoneyRun = async (action, success) => {
      const result = await action(app)
      if (!result.ok) {
        toast.error(ERROR_COPY[result.error])
        return result
      }
      setData(await app.getOverview({ month, today }))
      const message = typeof success === 'function' ? success(result.value) : success
      if (message) toast(message)
      return result
    }
    const restart = (next: MoneyMockStart) => {
      setMonth(thisMonth)
      setApp(createMockMoneyContainer(next, today, reader))
    }
    return { data, month, thisMonth, today, setMonth, run, restart }
  }, [app, data, month, thisMonth, today, reader])

  if (!store) return <LoadingState />
  return <MoneyStoreContext.Provider value={store}>{children}</MoneyStoreContext.Provider>
}
