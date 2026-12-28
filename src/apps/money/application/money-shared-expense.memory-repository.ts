import type { SharedExpense } from '../domain/money-shared-expense.entity'
import { createMemoryRows } from './money-rows.memory-repository'
import type { SharedExpenseRepository } from './money-shared-expense.repository'

/** Us expenses in memory. */
export const createMemorySharedExpenseRepository = (
  seed: readonly SharedExpense[] = [],
): SharedExpenseRepository => {
  const rows = createMemoryRows(seed)
  return {
    list: async () => rows.visible(),
    findById: async (id) => rows.find(id),
    save: async (expense) => rows.put(expense),
    softDelete: async (id) => rows.softDelete(id),
  }
}
