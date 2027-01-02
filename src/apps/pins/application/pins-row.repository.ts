/**
 * Where one kind of Places row is kept (places, links, stills, visits and the rest). Lists hold
 * what the reader may see and skip deleted rows.
 */
export type RowRepository<T extends { id: string }> = {
  list: () => Promise<T[]>
  findById: (id: string) => Promise<T | null>
  /** Adds the row, or replaces the one with the same id. Gives it back as it is now kept. */
  save: (row: T) => Promise<T>
  /** Marks the row deleted (ADR-0003); it is never removed. */
  softDelete: (id: string) => Promise<void>
  /** Brings back a row deleted by mistake; false when there is none to bring back. */
  restore: (id: string) => Promise<boolean>
}
