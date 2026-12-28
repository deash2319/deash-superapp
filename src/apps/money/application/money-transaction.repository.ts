import type { MoneyTransaction } from '../domain/money-transaction.entity'

/** Where Mine is kept. Only the signed-in person's own rows are ever read (ADR-0008). */
export type TransactionRepository = {
  listOwn: () => Promise<MoneyTransaction[]>
  findById: (id: string) => Promise<MoneyTransaction | null>
  /** Adds the transaction, or replaces the one with the same id. */
  save: (transaction: MoneyTransaction) => Promise<void>
  softDelete: (id: string) => Promise<void>
  /** Statement lines already imported, deleted ones included, so a re-import skips them. */
  importedRefs: () => Promise<ReadonlySet<string>>
}
