import type { MoneyCategory } from '../domain/money-category.entity'
import type { CategoryRepository } from './money-category.repository'
import { createMemoryRows } from './money-rows.memory-repository'

/** Categories in memory, seen as `viewerId` sees them: shared ones and their own. */
export const createMemoryCategoryRepository = (
  viewerId: string,
  seed: readonly MoneyCategory[] = [],
): CategoryRepository => {
  const rows = createMemoryRows(seed)
  return {
    listVisible: async () =>
      rows.visible().filter((row) => row.ownerId === null || row.ownerId === viewerId),
    everMade: async () => ({
      mine: rows.everything().some((row) => row.ownerId === viewerId),
      us: rows.everything().some((row) => row.ownerId === null),
    }),
    findDeleted: async (id) =>
      rows.find(id) === null
        ? (rows.everything().find((row) => row.id === id && row.ownerId === null) ?? null)
        : null,
    add: async (categories) => categories.forEach(rows.put),
    save: async (category) => rows.put(category),
    softDelete: async (id) => rows.softDelete(id),
  }
}
