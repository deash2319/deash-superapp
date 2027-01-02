import { z } from 'zod'
import type { ScanRepository } from '../application/money-scan.repository'
import type { ScanItem } from '../domain/money-scan.entity'
import {
  friendBillRow,
  friendShareRow,
  mapRows,
  scanItemRow,
  scanItemRowSchema,
  scanRow,
  scanRowSchema,
  sharedExpenseChanges,
  toScan,
  toScanItem,
} from './money.mappers'
import { callMoney, moneyTable, unwrap, type MoneyDb } from './money-rows.supabase-repository'

const SCAN_COLUMNS =
  'id, spent_on, description, paid_by, paid_by_friend, service_percent, gst_percent, present, created_by, created_at'

const savedSchema = z.enum(['saved', 'not-found'])

/**
 * Receipts with friends in `money.scans`, with their items in `money.scan_items`. Both of you see
 * and can change every row; RLS keeps them inside the household. A database function saves one with
 * its part in Us and its part with friends, so they never disagree.
 */
export const createSupabaseScanRepository = (db: MoneyDb): ScanRepository => {
  const itemsOf = async (scanId: string): Promise<ScanItem[]> => {
    const rows = unwrap(
      await moneyTable(db, 'scan_items')
        .select('id, name, amount_cents, had, position')
        .eq('scan_id', scanId)
        .eq('is_deleted', false),
      'list receipt items',
    ) as unknown[]
    return mapRows(scanItemRowSchema, rows, toScanItem)
  }

  return {
    findById: async (id) => {
      const row = unwrap(
        await moneyTable(db, 'scans')
          .select(SCAN_COLUMNS)
          .eq('id', id)
          .eq('is_deleted', false)
          .maybeSingle(),
        'find receipt',
      )
      return row ? toScan(scanRowSchema.parse(row), await itemsOf(id)) : null
    },

    save: async (scan, { expense, bill }) =>
      savedSchema.parse(
        unwrap(
          await callMoney(db, 'save_scan', {
            p_scan: scanRow(scan, db),
            p_items: scan.items.map(scanItemRow),
            p_expense: expense && {
              id: expense.id,
              created_at: expense.createdAt.toISOString(),
              ...sharedExpenseChanges(expense),
            },
            p_bill: bill && friendBillRow(bill, db),
            p_shares: bill?.shares.map(friendShareRow) ?? [],
          }),
          'save a receipt',
        ),
      ),

    softDelete: async (id) => {
      unwrap(await callMoney(db, 'delete_scan', { p_id: id }), 'delete a receipt')
    },
  }
}
