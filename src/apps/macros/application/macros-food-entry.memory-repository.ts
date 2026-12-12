import type { FoodEntry } from '../domain/macros-food-entry.entity'
import type { FoodEntryRepository } from './macros-food-entry.repository'

type Row = { entry: FoodEntry; isDeleted: boolean }

/** Foods held in memory: the fake for use-case tests and the store behind the sample data. */
export const createMemoryFoodEntryRepository = (
  seed: readonly FoodEntry[] = [],
): FoodEntryRepository => {
  const rows = new Map<string, Row>(seed.map((entry) => [entry.id, { entry, isDeleted: false }]))
  const visible = () => [...rows.values()].filter((row) => !row.isDeleted).map((row) => row.entry)
  return {
    listForPerson: async (personId, since) =>
      visible().filter((entry) => entry.personId === personId && entry.eatenOn >= since),
    findById: async (id) => visible().find((entry) => entry.id === id) ?? null,
    save: async (entry) => {
      rows.set(entry.id, { entry, isDeleted: false })
    },
    softDelete: async (id) => {
      const row = rows.get(id)
      if (row) rows.set(id, { ...row, isDeleted: true })
    },
    restore: async (id) => {
      const row = rows.get(id)
      if (!row?.isDeleted) return false
      rows.set(id, { ...row, isDeleted: false })
      return true
    },
  }
}
