import type { RowRepository } from './nook-row.repository'

type Stored<T> = { row: T; isDeleted: boolean }

/** Rows held in memory: the fake for use-case tests and the store behind the sample library. */
export const createMemoryRowRepository = <T extends { id: string }>(
  seed: readonly T[] = [],
): RowRepository<T> => {
  const rows = new Map<string, Stored<T>>(seed.map((row) => [row.id, { row, isDeleted: false }]))
  const visible = () =>
    [...rows.values()].filter((stored) => !stored.isDeleted).map((stored) => stored.row)
  const mark = (id: string, isDeleted: boolean) => {
    const stored = rows.get(id)
    if (!stored || stored.isDeleted === isDeleted) return false
    rows.set(id, { ...stored, isDeleted })
    return true
  }
  return {
    list: async () => visible(),
    findById: async (id) => visible().find((row) => row.id === id) ?? null,
    save: async (row) => {
      rows.set(row.id, { row, isDeleted: false })
    },
    softDelete: async (id) => {
      mark(id, true)
    },
    restore: async (id) => mark(id, false),
  }
}
