import { z } from 'zod'
import type { SettlementRepository } from '../application/money-settlement.repository'
import { mapRows, settlementRowSchema, toSettlement } from './money.mappers'
import {
  callMoney,
  moneyTable,
  readAll,
  unwrap,
  type MoneyDb,
} from './money-rows.supabase-repository'

const settledSchema = z.enum(['saved', 'changed-meanwhile'])
const undoneSchema = z.enum(['saved', 'not-found'])

/**
 * Paying each other back, in `money.settlements`. Shared by the household. Database functions
 * record and undo a payment, so the bills it settles always go with it.
 */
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

  settleUp: async (settlement, { balanceCents, settles }) =>
    settledSchema.parse(
      unwrap(
        await callMoney(db, 'settle_up', {
          p_id: settlement.id,
          p_household: db.householdId,
          p_from: settlement.fromId,
          p_to: settlement.toId,
          p_amount_cents: settlement.amountCents,
          p_settled_on: settlement.settledOn,
          p_note: settlement.note,
          // The function counts from the side of whoever is paid.
          p_balance: Math.abs(balanceCents),
          p_settles: settles,
        }),
        'settle up',
      ),
    ),

  undo: async (id) =>
    undoneSchema.parse(
      unwrap(await callMoney(db, 'undo_settlement', { p_id: id }), 'undo a settlement'),
    ),
})
