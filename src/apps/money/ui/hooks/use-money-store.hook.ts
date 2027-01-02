import { createContext, useContext } from 'react'
import type { Result } from '@/lib/result'
import type { MoneyError } from '../../domain/money.constants'
import type { BillQueue } from './use-money-bill-queue.hook'
import type { MoneyContainer, MoneyMockStart, MoneyOverview } from '../../server/money.container'

/**
 * Runs one use case, tells the person how it went and refreshes the data. Gives back the
 * use case's result, so a screen can use what it returned. With `isReading` it only does the first:
 * there is nothing new to refresh, and the screen says itself what it could not open.
 */
export type MoneyRun = <T>(
  action: (app: MoneyContainer) => Promise<Result<T, MoneyError>>,
  success?: string | ((value: T) => string),
  how?: { isReading: boolean },
) => Promise<Result<T, MoneyError>>

export type MoneyStore = BillQueue & {
  data: MoneyOverview
  /** The month on screen, `YYYY-MM`. */
  month: string
  /** The current month, the latest the month switcher goes to. */
  thisMonth: string
  today: Date
  setMonth: (month: string) => void
  run: MoneyRun
  /** True while Money runs on sample data in the browser; false once it reads Supabase. */
  isSample: boolean
  /** Sample data only: starts again from the sample or from nothing. Does nothing otherwise. */
  restart: (start: MoneyMockStart) => void
}

export const MoneyStoreContext = createContext<MoneyStore | null>(null)

/** The data every Money screen shows, and the way to change it. */
export const useMoneyStore = () => {
  const store = useContext(MoneyStoreContext)
  if (!store) throw new Error('useMoneyStore needs <MoneyStore> around it')
  return store
}

/** Names a household member as the screens say it: "You" for the person signed in. */
export const useMoneyNames = () => {
  const { data } = useMoneyStore()
  const { me, partner } = data.people
  const nameOf = (personId: string) => {
    if (personId === me.id) return 'You'
    return partner?.id === personId ? partner.name : 'Someone else'
  }
  return { me, partner, nameOf }
}
