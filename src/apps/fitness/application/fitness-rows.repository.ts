/**
 * Where one kind of row is kept. Every fitness entity uses this shape: the use cases filter by
 * person themselves, so the Supabase versions stay one plain query per table.
 */
export type RowRepository<T extends { id: string }> = {
  /** Every row that is not deleted. */
  list: () => Promise<T[]>
  findById: (id: string) => Promise<T | null>
  /** Adds the row, or replaces the one with the same id. */
  save: (row: T) => Promise<void>
  /** Marks the row deleted; it is never erased (ADR-0003). */
  remove: (id: string) => Promise<void>
}

/** Rows whose delete can be undone. */
export type RestorableRows<T extends { id: string }> = RowRepository<T> & {
  /** A row marked deleted, to check before bringing it back; null when it is live or unknown. */
  findDeleted: (id: string) => Promise<T | null>
  /** Takes the delete back. */
  restore: (id: string) => Promise<void>
}
