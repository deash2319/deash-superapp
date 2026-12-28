import type { RowRepository } from './wedding-row.repository'

type Stored<T> = { row: T; isDeleted: boolean }

/** Rows held in memory: the fake for use-case tests and the store behind the sample data. */
export const createMemoryRowRepository = <T extends { id: string }>(
  seed: readonly T[] = [],
): RowRepository<T> => {
  const rows = new Map<string, Stored<T>>(seed.map((row) => [row.id, { row, isDeleted: false }]))
  const visible = () => [...rows.values()].filter((stored) => !stored.isDeleted)
  return {
    list: async () => visible().map((stored) => stored.row),
    findById: async (id) => visible().find((stored) => stored.row.id === id)?.row ?? null,
    save: async (row) => {
      rows.set(row.id, { row, isDeleted: false })
    },
    softDelete: async (id) => {
      const stored = rows.get(id)
      if (stored) rows.set(id, { ...stored, isDeleted: true })
    },
  }
}
