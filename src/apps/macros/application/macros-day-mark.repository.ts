import type { DateKey } from '../domain/macros-day.entity'
import type { DayMark, MainMeal } from '../domain/macros-day-mark.entity'

/** Where what each person said about their days is kept: one mark a meal, and one a whole day. */
export type DayMarkRepository = {
  listForPerson: (personId: string, since: DateKey) => Promise<DayMark[]>
  /** Sets a mark in place of the one there was, which is kept as deleted (ADR-0003). */
  set: (mark: DayMark) => Promise<void>
  /** Takes back the mark on a meal, or on the whole day when `meal` is null. */
  clear: (personId: string, day: DateKey, meal: MainMeal | null) => Promise<void>
}
