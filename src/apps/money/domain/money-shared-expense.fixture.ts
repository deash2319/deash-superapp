import type { SharedExpense } from './money-shared-expense.entity'

/** A made-up bill that you paid, for tests; `id` is its name too. */
export const testBill = (id: string, overrides: Partial<SharedExpense> = {}): SharedExpense => ({
  id,
  spentOn: '2026-12-08',
  description: id,
  amountCents: 1000,
  overseas: null,
  categoryId: null,
  sortedBy: null,
  isToSort: false,
  paidBy: 'me',
  otherOwesCents: 500,
  otherOwesPercent: null,
  servicePercent: null,
  gstPercent: null,
  items: [],
  settledBy: null,
  scanId: null,
  note: null,
  createdBy: 'me',
  createdAt: new Date(2026, 11, 8),
  ...overrides,
})
