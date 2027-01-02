import { filedByPerson, type SharedExpense } from '../domain/money-shared-expense.entity'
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
    findByScan: async (scanId) =>
      rows.visible().find((expense) => expense.scanId === scanId) ?? null,
    save: async (expense, { keepsCategory } = { keepsCategory: false }) => {
      const before = keepsCategory ? rows.find(expense.id) : null
      rows.put(before ? { ...expense, ...filedByPerson(before.categoryId, before) } : expense)
    },
    moveCategory: async (fromId, toId) =>
      rows
        .visible()
        .filter(({ categoryId }) => categoryId === fromId)
        .forEach((expense) => rows.put({ ...expense, ...filedByPerson(toId, expense) })),
    softDelete: async (id) => rows.softDelete(id),
  }
}
