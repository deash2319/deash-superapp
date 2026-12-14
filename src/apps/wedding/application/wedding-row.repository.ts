/**
 * Where one kind of wedding row is kept (invites, guests, tables, vendors, payments, to-dos).
 * The planner is small, so each list is read whole. Reads skip deleted rows.
 */
export type RowRepository<T extends { id: string }> = {
  list: () => Promise<T[]>
  findById: (id: string) => Promise<T | null>
  /** Adds the row, or replaces the one with the same id. */
  save: (row: T) => Promise<void>
  /** Marks the row deleted (ADR-0003); it is never removed. */
  softDelete: (id: string) => Promise<void>
}
