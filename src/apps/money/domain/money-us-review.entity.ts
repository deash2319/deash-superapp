import { sumCents } from './money-amount.entity'
import {
  balanceFor,
  isByItem,
  splitModeOf,
  type Settlement,
  type SharedExpense,
} from './money-shared-expense.entity'
import { EVEN_PERCENT, formatPercent, restOf } from './money-split.entity'
import { byNewest } from './money-transaction.entity'

/** A bill in the review. Plus: the other person owes you for it. Minus: you owe them. */
export type ReviewBill = { expense: SharedExpense; owedCents: number }

export type ReviewGroup = {
  key: string
  kind: 'percent' | 'exact' | 'items'
  /** What you cover, for a group split by percentage. */
  myPercent: number | null
  /** What the bills in it come to, whoever paid. */
  totalCents: number
  /** Newest first. */
  bills: ReviewBill[]
}

/** Everything that is not settled, for checking the splits before settling up. */
export type UsReview = {
  groups: ReviewGroup[]
  /** Plus: the other person owes you. Every bill and payment, whatever the month. */
  netCents: number
  /**
   * The rest of the net: part payments, and later changes to settled bills. With it the groups
   * always add up to what is owed.
   */
  adjustmentCents: number
  openIds: string[]
  /** Bills with no category. A reminder only, as they are in the groups too. */
  unsortedCount: number
  /** Overseas bills whose SGD amount still comes from a rate. */
  estimateCount: number
}

/** What you cover of a bill; null when that was not a percentage. */
const myPercentOf = (expense: SharedExpense, me: string) => {
  const fromPayer = (payerPercent: number) =>
    expense.paidBy === me ? payerPercent : restOf(payerPercent)
  switch (splitModeOf(expense)) {
    case 'percent':
      return fromPayer(restOf(expense.otherOwesPercent ?? EVEN_PERCENT))
    case 'half':
      return EVEN_PERCENT
    case 'all-theirs':
      return fromPayer(0)
    case 'all-mine':
      return fromPayer(100)
    case 'custom':
      return null
  }
}

/** How a bill was split, from one person's side. */
export type SplitKind = Pick<ReviewGroup, 'kind' | 'myPercent'>

export const splitKindOf = (expense: SharedExpense, me: string): SplitKind => {
  if (isByItem(expense)) return { kind: 'items', myPercent: null }
  const myPercent = myPercentOf(expense, me)
  return { kind: myPercent === null ? 'exact' : 'percent', myPercent }
}

/** How a bill was split, your side first: "65/35". */
export const shareWords = ({ kind, myPercent }: SplitKind) => {
  if (kind === 'items') return 'by item'
  if (myPercent === null) return 'exact amounts'
  return `${formatPercent(myPercent)}/${formatPercent(restOf(myPercent))}`.replaceAll('%', '')
}

const KIND_ORDER = ['percent', 'exact', 'items'] as const

/** 50/50 first, then the other percentages with the most bills first, exact amounts, by item. */
const byKind = (a: ReviewGroup, b: ReviewGroup) =>
  KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) ||
  Number(b.myPercent === EVEN_PERCENT) - Number(a.myPercent === EVEN_PERCENT) ||
  b.bills.length - a.bills.length ||
  (b.myPercent ?? 0) - (a.myPercent ?? 0)

/** What there is to check before settling: every open bill, grouped by how it was split. */
export const usReview = (
  me: string,
  expenses: readonly SharedExpense[],
  settlements: readonly Settlement[],
): UsReview => {
  const open = byNewest(expenses.filter(({ settledBy }) => settledBy === null))
  const groups = new Map<string, ReviewGroup>()
  for (const expense of open) {
    const { kind, myPercent } = splitKindOf(expense, me)
    const key = `${kind} ${myPercent ?? ''}`.trim()
    const group = groups.get(key) ?? { key, kind, myPercent, totalCents: 0, bills: [] }
    const owedCents = expense.paidBy === me ? expense.otherOwesCents : -expense.otherOwesCents
    group.bills.push({ expense, owedCents })
    group.totalCents += expense.amountCents
    groups.set(key, group)
  }
  const netCents = balanceFor(me, expenses, settlements)
  const listed = sumCents(
    [...groups.values()].flatMap(({ bills }) => bills.map(({ owedCents }) => owedCents)),
  )
  return {
    groups: [...groups.values()].sort(byKind),
    netCents,
    adjustmentCents: netCents - listed,
    openIds: open.map(({ id }) => id),
    unsortedCount: open.filter(({ categoryId }) => categoryId === null).length,
    estimateCount: open.filter(({ overseas }) => overseas?.isEstimate).length,
  }
}

/** A payment between the two of you, with the bills it settled. */
export type PaidBack = { settlement: Settlement; bills: SharedExpense[] }

/** Every payment, newest first, with the bills it settled. */
export const paidBack = (
  expenses: readonly SharedExpense[],
  settlements: readonly Settlement[],
): PaidBack[] =>
  [...settlements]
    .sort(
      (a, b) =>
        b.settledOn.localeCompare(a.settledOn) || b.createdAt.getTime() - a.createdAt.getTime(),
    )
    .map((settlement) => ({
      settlement,
      bills: byNewest(expenses.filter(({ settledBy }) => settledBy === settlement.id)),
    }))
