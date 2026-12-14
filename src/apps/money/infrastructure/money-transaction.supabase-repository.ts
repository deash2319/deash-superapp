import type { TransactionRepository } from '../application/money-transaction.repository'
import {
  mapRows,
  toTransaction,
  transactionChanges,
  transactionRow,
  transactionRowSchema,
} from './money.mappers'
import {
  moneyTable,
  readAll,
  saveRow,
  softDeleted,
  unwrap,
  type MoneyDb,
} from './money-rows.supabase-repository'

const COLUMNS =
  'id, owner_id, spent_on, description, amount_cents, kind, category_id, note, source, source_ref, created_at'

/**
 * Mine in `money.transactions`. RLS already hides the partner's rows (ADR-0008); the explicit
 * owner filter says the same thing in code, so a mistake in either still shows only your own.
 */
export const createSupabaseTransactionRepository = (db: MoneyDb): TransactionRepository => ({
  listOwn: async () => {
    const rows = await readAll('list transactions', (from, to) =>
      moneyTable(db, 'transactions')
        .select(COLUMNS)
        .eq('owner_id', db.userId)
        .eq('is_deleted', false)
        .order('id')
        .range(from, to),
    )
    return mapRows(transactionRowSchema, rows, toTransaction)
  },

  findById: async (id) => {
    const row = unwrap(
      await moneyTable(db, 'transactions')
        .select(COLUMNS)
        .eq('id', id)
        .eq('owner_id', db.userId)
        .eq('is_deleted', false)
        .maybeSingle(),
      'find transaction',
    )
    return row ? toTransaction(transactionRowSchema.parse(row)) : null
  },

  save: (transaction) =>
    saveRow(
      db,
      'transactions',
      transaction.id,
      transactionChanges(transaction),
      transactionRow(transaction, db),
    ),

  softDelete: async (id) => {
    unwrap(
      await moneyTable(db, 'transactions')
        .update(softDeleted(db))
        .eq('id', id)
        .eq('owner_id', db.userId),
      'delete transaction',
    )
  },

  importedRefs: async () => {
    // Deleted rows count too: a line you removed should not come back on the next import.
    const rows = (await readAll('list imported lines', (from, to) =>
      moneyTable(db, 'transactions')
        .select('id, source_ref')
        .eq('owner_id', db.userId)
        .eq('source', 'statement')
        .not('source_ref', 'is', null)
        .order('id')
        .range(from, to),
    )) as { source_ref: string }[]
    return new Set(rows.map((row) => row.source_ref))
  },
})
