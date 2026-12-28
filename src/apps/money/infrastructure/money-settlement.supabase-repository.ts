import type { SettlementRepository } from '../application/money-settlement.repository'
import {
  mapRows,
  settlementChanges,
  settlementRow,
  settlementRowSchema,
  toSettlement,
} from './money.mappers'
import {
  moneyTable,
  readAll,
  saveRow,
  softDeleted,
  unwrap,
  type MoneyDb,
} from './money-rows.supabase-repository'

/** Paying each other back, in `money.settlements`. Shared by the household. */
export const createSupabaseSettlementRepository = (db: MoneyDb): SettlementRepository => ({
  list: async () => {
    const rows = await readAll('list settlements', (from, to) =>
      moneyTable(db, 'settlements')
        .select('id, from_id, to_id, amount_cents, settled_on, note, created_at')
        .eq('is_deleted', false)
        .order('id')
        .range(from, to),
    )
    return mapRows(settlementRowSchema, rows, toSettlement)
  },

  save: (settlement) =>
    saveRow(
      db,
      'settlements',
      settlement.id,
      settlementChanges(settlement),
      settlementRow(settlement, db),
    ),

  softDelete: async (id) => {
    unwrap(
      await moneyTable(db, 'settlements').update(softDeleted(db)).eq('id', id),
      'delete settlement',
    )
  },
})
