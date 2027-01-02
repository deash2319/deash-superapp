/**
 * Where one kind of Nook row is kept (books, reviews, notes, lists, what is on them, goals).
 * Lists hold both people's rows, as far as the reader may see them, and skip deleted ones.
 */
export type RowRepository<T extends { id: string }> = {
  list: () => Promise<T[]>
  findById: (id: string) => Promise<T | null>
  /** Adds the row, or replaces the one with the same id. */
  save: (row: T) => Promise<void>
  /** Marks the row deleted (ADR-0003); it is never removed. */
  softDelete: (id: string) => Promise<void>
  /** Brings back a row deleted by mistake; false when there is none to bring back. */
  restore: (id: string) => Promise<boolean>
}
