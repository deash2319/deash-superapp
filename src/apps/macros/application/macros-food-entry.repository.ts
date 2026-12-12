import type { DateKey } from '../domain/macros-day.entity'
import type { FoodEntry } from '../domain/macros-food-entry.entity'

/** Where foods eaten are kept. Reads skip deleted entries. */
export type FoodEntryRepository = {
  /** One person's foods from `since` to today, in no set order. */
  listForPerson: (personId: string, since: DateKey) => Promise<FoodEntry[]>
  findById: (id: string) => Promise<FoodEntry | null>
  /** Adds the entry, or replaces the one with the same id. */
  save: (entry: FoodEntry) => Promise<void>
  /** Marks the entry deleted (ADR-0003); it is never removed. */
  softDelete: (id: string) => Promise<void>
  /** Brings back an entry deleted by mistake; false when there is none to bring back. */
  restore: (id: string) => Promise<boolean>
}
