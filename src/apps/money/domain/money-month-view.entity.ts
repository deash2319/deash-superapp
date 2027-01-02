import { bigOf, groupCategories, type MoneyCategory } from './money-category.entity'
import type { SharedExpense } from './money-shared-expense.entity'

/** The ways Record shows a month of shared bills; the first is the one it starts on. */
export const MONTH_VIEWS = ['day', 'category', 'bubbles'] as const
export type MonthView = (typeof MONTH_VIEWS)[number]

/** A bill in a list, with whatever the screen keeps beside it. */
type Row = { expense: SharedExpense }

/** The rows under each day they have, in the order they came. */
export const byDay = <T extends Row>(rows: readonly T[]): { day: string; rows: T[] }[] => {
  const days = new Map<string, T[]>()
  for (const row of rows) {
    const { spentOn } = row.expense
    days.set(spentOn, [...(days.get(spentOn) ?? []), row])
  }
  return [...days].map(([day, bills]) => ({ day, rows: bills }))
}

const sumOf = (rows: readonly Row[]) =>
  rows.reduce((total, { expense }) => total + expense.amountCents, 0)

/** A big category with its bills, its small ones' too; `big` is null for what needs sorting. */
export type CategorySection<T> = { big: MoneyCategory | null; totalCents: number; rows: T[] }

/**
 * The rows under each big category, biggest first, and what needs sorting last. A category with a
 * budget shows with nothing in it too.
 */
export const byCategory = <T extends Row>(
  rows: readonly T[],
  categories: readonly MoneyCategory[],
): CategorySection<T>[] => {
  const inBig = (big: MoneyCategory | null) =>
    rows.filter(({ expense }) => bigOf(categories, expense.categoryId)?.id === big?.id)
  const sectionOf = (big: MoneyCategory | null) => {
    const bills = inBig(big)
    return { big, totalCents: sumOf(bills), rows: bills }
  }
  const sorted = groupCategories(categories)
    .map(({ big }) => sectionOf(big))
    .filter(({ big, rows: bills }) => bills.length > 0 || big?.monthlyBudgetCents != null)
    .sort((a, b) => b.totalCents - a.totalCents)
  const unsorted = sectionOf(null)
  return unsorted.rows.length > 0 ? [...sorted, unsorted] : sorted
}

/**
 * What was spent in each category that a bill is in, small or big, biggest first. Null is what
 * needs sorting.
 */
export const spentByCategory = (rows: readonly Row[], categories: readonly MoneyCategory[]) => {
  const spent = new Map<MoneyCategory | null, number>()
  for (const { expense } of rows) {
    const category = categories.find(({ id }) => id === expense.categoryId) ?? null
    spent.set(category, (spent.get(category) ?? 0) + expense.amountCents)
  }
  return [...spent]
    .map(([category, cents]) => ({ category, cents }))
    .sort((a, b) => b.cents - a.cents)
}
