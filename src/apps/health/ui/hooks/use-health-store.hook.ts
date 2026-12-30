import { createContext, useContext, type ComponentType } from 'react'
import type { DayKey } from '../../domain/health-day.entity'
import type { DayAnswer, Ledger } from '../../domain/health-log.entity'
import type { HealthStart } from '../../domain/health-start.entity'

/** A form Macros lends Health to log food on a day; it closes itself when done (ADR-0028). */
export type AddFoodForm = ComponentType<{ day: DayKey; onClose: () => void }>

export type HealthStore = {
  start: HealthStart
  today: DayKey
  own: Ledger
  /** Null without another person in the household. */
  other: { name: string; ledger: Ledger } | null
  /** Remembers what was said about a day that looked half logged; null takes it back. */
  answer: (day: DayKey, answer: DayAnswer | null) => void
  addFood: (day: DayKey) => void
  /** Reads everything again, after a meal or a workout was changed on another app's screen. */
  refresh: () => void
}

export const HealthStoreContext = createContext<HealthStore | null>(null)

/** Everything Health's own pages show. */
export const useHealthStore = () => {
  const store = useContext(HealthStoreContext)
  if (!store) throw new Error('useHealthStore needs <HealthStoreProvider> around it')
  return store
}
