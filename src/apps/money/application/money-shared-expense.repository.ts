import type { SharedExpense } from '../domain/money-shared-expense.entity'

/** Where Us expenses and their items are kept. Both of you see them. */
export type SharedExpenseRepository = {
  list: () => Promise<SharedExpense[]>
  findById: (id: string) => Promise<SharedExpense | null>
  /** The two of you's part of a receipt with friends, if it has one. */
  findByScan: (scanId: string) => Promise<SharedExpense | null>
  /**
   * Adds the expense with its items, or replaces the one with the same id. With `keepsCategory`
   * its category is left as it is there, because the sorting may be filling it in right now.
   */
  save: (expense: SharedExpense, options?: { keepsCategory: boolean }) => Promise<void>
  /** Moves every bill in one category to another. */
  moveCategory: (fromId: string, toId: string) => Promise<void>
  softDelete: (id: string) => Promise<void>
}
