type Row<T> = { value: T; isDeleted: boolean }

/**
 * A table held in memory, shared by the Money memory repositories. Deletes set a flag and
 * reads skip it, like the database (ADR-0003).
 */
export const createMemoryRows = <T extends { id: string }>(seed: readonly T[] = []) => {
  const rows = new Map<string, Row<T>>(seed.map((value) => [value.id, { value, isDeleted: false }]))
  return {
    visible: () => [...rows.values()].filter((row) => !row.isDeleted).map((row) => row.value),
    everything: () => [...rows.values()].map((row) => row.value),
    find: (id: string) => {
      const row = rows.get(id)
      return row && !row.isDeleted ? row.value : null
    },
    /** Adds or replaces. One that was deleted stays deleted, as in the database. */
    put: (value: T) => {
      rows.set(value.id, { value, isDeleted: rows.get(value.id)?.isDeleted ?? false })
    },
    softDelete: (id: string) => {
      const row = rows.get(id)
      if (row) rows.set(id, { ...row, isDeleted: true })
    },
  }
}
