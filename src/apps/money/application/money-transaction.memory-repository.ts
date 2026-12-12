import type { MoneyTransaction } from '../domain/money-transaction.entity'
import { createMemoryRows } from './money-rows.memory-repository'
import type { TransactionRepository } from './money-transaction.repository'

/** Mine in memory, seen as `viewerId` sees it: only their own rows, as RLS does. */
export const createMemoryTransactionRepository = (
  viewerId: string,
  seed: readonly MoneyTransaction[] = [],
): TransactionRepository => {
  const rows = createMemoryRows(seed)
  const own = (row: MoneyTransaction) => row.ownerId === viewerId
  return {
    listOwn: async () => rows.visible().filter(own),
    findById: async (id) => {
      const row = rows.find(id)
      return row && own(row) ? row : null
    },
    save: async (transaction) => rows.put(transaction),
    softDelete: async (id) => rows.softDelete(id),
    importedRefs: async () =>
      new Set(
        rows
          .everything()
          .filter((row) => own(row) && row.source === 'statement' && row.sourceRef !== null)
          .map((row) => row.sourceRef as string),
      ),
  }
}
