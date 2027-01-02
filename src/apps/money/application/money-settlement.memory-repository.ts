import { balanceFor, type Settlement } from '../domain/money-shared-expense.entity'
import { createMemoryRows } from './money-rows.memory-repository'
import type { SettlementRepository } from './money-settlement.repository'
import { createMemorySharedExpenseRepository } from './money-shared-expense.memory-repository'
import type { SharedExpenseRepository } from './money-shared-expense.repository'

/**
 * Settlements in memory. It changes the bills too, as a payment settles them; the database does
 * the same in `money.settle_up`.
 */
export const createMemorySettlementRepository = (
  seed: readonly Settlement[] = [],
  expenses: SharedExpenseRepository = createMemorySharedExpenseRepository(),
): SettlementRepository => {
  const rows = createMemoryRows(seed)
  return {
    list: async () => rows.visible(),

    settleUp: async (settlement, { balanceCents, settles }) => {
      const { id, fromId, toId, amountCents } = settlement
      if (rows.everything().some((row) => row.id === id)) {
        // Sent again after the answer got lost; with anything else in it, it is not what was saved.
        const before = rows.find(id)
        const isSame =
          before?.fromId === fromId && before.toId === toId && before.amountCents === amountCents
        return isSame ? 'saved' : 'changed-meanwhile'
      }
      const bills = await expenses.list()
      const owed = balanceFor(toId, bills, rows.visible())
      if (owed !== Math.abs(balanceCents)) return 'changed-meanwhile'
      const open = bills.filter(({ settledBy }) => settledBy === null)
      if (settles.length > 0) {
        const ids = open.map((bill) => bill.id)
        const isAsSeen = [...ids].sort().join() === [...settles].sort().join()
        if (!isAsSeen || amountCents !== owed) return 'changed-meanwhile'
      }
      rows.put(settlement)
      for (const bill of open) {
        if (settles.includes(bill.id)) await expenses.save({ ...bill, settledBy: id })
      }
      return 'saved'
    },

    undo: async (id) => {
      if (!rows.find(id)) return 'not-found'
      rows.softDelete(id)
      for (const bill of await expenses.list()) {
        if (bill.settledBy === id) await expenses.save({ ...bill, settledBy: null })
      }
      return 'saved'
    },
  }
}
