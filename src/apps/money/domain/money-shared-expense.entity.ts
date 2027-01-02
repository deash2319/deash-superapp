import type { OverseasAmount } from './money-currency.entity'
import { EVEN_PERCENT, owedByPercent } from './money-split.entity'
import type { SplitFor, SplitMode } from './money.constants'

/** One line of an itemised bill; a negative amount is a discount. */
export type SplitItem = {
  id: string
  name: string
  amountCents: number
  forWhom: SplitFor
  position: number
}

/**
 * Something one of you paid for both of you, in Us. `otherOwesCents` is what the one who
 * didn't pay owes the one who did; the rest is the payer's own share.
 */
export type SharedExpense = {
  id: string
  /** `YYYY-MM-DD`. */
  spentOn: string
  description: string
  /** What it comes to in SGD; every balance is made of this. */
  amountCents: number
  /** What was paid, when that was in another currency. */
  overseas: OverseasAmount | null
  categoryId: string | null
  /** Who chose, or cleared, its category: one of you, or the sorting. Null while nobody has. */
  sortedBy: 'person' | 'auto' | null
  /** Still blank, and about to be sorted by itself. */
  isToSort: boolean
  paidBy: string
  otherOwesCents: number
  /** Set when the bill was split by percentage: the share `otherOwesCents` was worked out from. */
  otherOwesPercent: number | null
  /** Set when the bill was split item by item. */
  servicePercent: number | null
  gstPercent: number | null
  items: readonly SplitItem[]
  /** The payment that settled it, if any. It stays settled when the bill is changed later. */
  settledBy: string | null
  /** The receipt with friends on it that this is the two of you's part of. */
  scanId: string | null
  note: string | null
  createdBy: string
  createdAt: Date
}

/** Where a bill is filed, and by whom. */
export type Filing = Pick<SharedExpense, 'categoryId' | 'sortedBy' | 'isToSort'>

/** How a bill is filed once a person saves it with this category; `before` is null for a new one. */
export const filedByPerson = (categoryId: string | null, before: Filing | null): Filing => {
  if (before && before.categoryId === categoryId) {
    return { categoryId, sortedBy: before.sortedBy, isToSort: before.isToSort }
  }
  const isLeftToSort = before === null && categoryId === null
  return { categoryId, sortedBy: isLeftToSort ? null : 'person', isToSort: isLeftToSort }
}

/** Money paid back from one of you to the other. It moves no money; it records that it moved. */
export type Settlement = {
  id: string
  fromId: string
  toId: string
  amountCents: number
  /** `YYYY-MM-DD`. */
  settledOn: string
  note: string | null
  createdAt: Date
}

/**
 * What the other person owes for a bill split without items.
 * `half` gives the odd cent to the payer, so it never asks for more than half; `percent` does the
 * same with a part of a cent.
 */
export const otherOwesFor = (
  amountCents: number,
  mode: SplitMode,
  { customCents = 0, otherPercent = EVEN_PERCENT } = {},
) => {
  if (mode === 'percent') return owedByPercent(amountCents, otherPercent)
  if (mode === 'half') return Math.floor(amountCents / 2)
  if (mode === 'all-theirs') return amountCents
  if (mode === 'all-mine') return 0
  return Math.min(amountCents, Math.max(0, customCents))
}

/** Split item by item: with its own items, or as part of a receipt with friends. */
export const isByItem = ({ items, scanId }: Pick<SharedExpense, 'items' | 'scanId'>) =>
  items.length > 0 || scanId !== null

/** Whether each of you covers half, however the bill was split. */
export const isEvenSplit = (expense: Pick<SharedExpense, 'amountCents' | 'otherOwesCents'>) =>
  expense.otherOwesCents === otherOwesFor(expense.amountCents, 'half')

/** The split mode that gives this split, for showing it again in the form. */
export const splitModeOf = (
  expense: Pick<SharedExpense, 'amountCents' | 'otherOwesCents' | 'otherOwesPercent'>,
): SplitMode => {
  if (expense.otherOwesPercent !== null) return 'percent'
  if (isEvenSplit(expense)) return 'half'
  if (expense.otherOwesCents === expense.amountCents) return 'all-theirs'
  if (expense.otherOwesCents === 0) return 'all-mine'
  return 'custom'
}

/** Each person's own share of a shared expense. */
export const shareOf = (expense: SharedExpense, personId: string) =>
  expense.paidBy === personId
    ? expense.amountCents - expense.otherOwesCents
    : expense.otherOwesCents

/**
 * Where the two of you stand, from one person's side. Positive: the other person owes `me`.
 * Negative: `me` owes them. Every expense and every settlement counts, whatever the month.
 */
export const balanceFor = (
  me: string,
  expenses: readonly SharedExpense[],
  settlements: readonly Settlement[],
) => {
  const fromExpenses = expenses.reduce(
    (total, expense) =>
      total + (expense.paidBy === me ? expense.otherOwesCents : -expense.otherOwesCents),
    0,
  )
  return settlements.reduce(
    (total, settlement) =>
      total +
      (settlement.fromId === me ? settlement.amountCents : 0) -
      (settlement.toId === me ? settlement.amountCents : 0),
    fromExpenses,
  )
}
