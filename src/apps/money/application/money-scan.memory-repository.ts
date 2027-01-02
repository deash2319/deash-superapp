import type { Scan } from '../domain/money-scan.entity'
import type { FriendBillRepository } from './money-friend.repository'
import { createMemoryRows } from './money-rows.memory-repository'
import type { ScanRepository } from './money-scan.repository'
import type { SharedExpenseRepository } from './money-shared-expense.repository'

type Parts = { expenses: SharedExpenseRepository; friendBills: FriendBillRepository }

/**
 * Receipts with friends in memory. It saves both parts too; the database does the same in
 * `money.save_scan`.
 */
export const createMemoryScanRepository = (
  seed: readonly Scan[],
  { expenses, friendBills }: Parts,
): ScanRepository => {
  const rows = createMemoryRows(seed)

  const dropExpense = async (scanId: string) => {
    // It has the scan's own id when it was saved just before with only the two of you on it.
    const expense = (await expenses.findByScan(scanId)) ?? (await expenses.findById(scanId))
    if (expense) await expenses.softDelete(expense.id)
  }
  const dropBill = async (scanId: string) => {
    const bill = await friendBills.findByScan(scanId)
    if (bill) await friendBills.softDelete(bill.id)
  }

  return {
    findById: async (id) => rows.find(id),

    save: async (scan, { expense, bill }) => {
      const isDeleted =
        rows.find(scan.id) === null && rows.everything().some(({ id }) => id === scan.id)
      if (isDeleted) return 'not-found'
      rows.put(scan)
      await (expense ? expenses.save(expense) : dropExpense(scan.id))
      await (bill ? friendBills.save(bill) : dropBill(scan.id))
      return 'saved'
    },

    softDelete: async (id) => {
      rows.softDelete(id)
      await dropExpense(id)
      await dropBill(id)
    },
  }
}
