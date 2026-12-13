import { categoriesFor, type MoneyCategory } from './money-category.entity'
import { shareOf, splitModeOf, type SharedExpense } from './money-shared-expense.entity'
import {
  byNewest,
  inMonth,
  needsCategory,
  spendCents,
  type MoneyTransaction,
} from './money-transaction.entity'
import { US_SHARE_LABEL } from './money.constants'

/** One bar on a month's breakdown. `id` is a category id or one of the two ids below. */
export type CategoryBar = {
  id: string
  name: string
  spentCents: number
  budgetCents: number | null
}

export const US_SHARE_BAR = 'us-share'
export const UNCATEGORISED_BAR = 'uncategorised'

const barsFrom = (
  categories: readonly MoneyCategory[],
  spentBy: ReadonlyMap<string | null, number>,
  uncategorisedName: string,
) => {
  const bars: CategoryBar[] = categories
    .map((category) => ({
      id: category.id,
      name: category.name,
      spentCents: spentBy.get(category.id) ?? 0,
      budgetCents: category.monthlyBudgetCents,
    }))
    .filter((bar) => bar.spentCents !== 0 || bar.budgetCents !== null)
  const loose = spentBy.get(null) ?? 0
  if (loose !== 0) {
    bars.push({
      id: UNCATEGORISED_BAR,
      name: uncategorisedName,
      spentCents: loose,
      budgetCents: null,
    })
  }
  return bars
}

const byMostSpent = (bars: CategoryBar[]) => bars.sort((a, b) => b.spentCents - a.spentCents)

const addTo = (totals: Map<string | null, number>, key: string | null, cents: number) =>
  totals.set(key, (totals.get(key) ?? 0) + cents)

/** Your month in Mine: your own spending, plus your share of Us as its own bar. */
export const mineMonth = (input: {
  me: string
  month: string
  transactions: readonly MoneyTransaction[]
  categories: readonly MoneyCategory[]
  usShareCents: number
}) => {
  const rows = inMonth(
    input.transactions.filter((transaction) => transaction.ownerId === input.me),
    input.month,
  )
  const known = new Set(categoriesFor(input.categories, { ownerId: input.me }).map(({ id }) => id))
  const spentBy = new Map<string | null, number>()
  for (const row of rows) {
    if (row.kind === 'income') continue
    addTo(
      spentBy,
      row.categoryId !== null && known.has(row.categoryId) ? row.categoryId : null,
      spendCents(row),
    )
  }
  const bars = barsFrom(
    categoriesFor(input.categories, { ownerId: input.me }),
    spentBy,
    'Needs a category',
  )
  if (input.usShareCents !== 0) {
    bars.push({
      id: US_SHARE_BAR,
      name: US_SHARE_LABEL,
      spentCents: input.usShareCents,
      budgetCents: null,
    })
  }
  const ownCents = rows.reduce((total, row) => total + spendCents(row), 0)
  return {
    totalCents: ownCents + input.usShareCents,
    incomeCents: rows
      .filter((row) => row.kind === 'income')
      .reduce((total, row) => total + row.amountCents, 0),
    bars: byMostSpent(bars),
    needsCategoryCount: rows.filter(needsCategory).length,
    transactions: byNewest(rows),
  }
}

/** The two of you in Us for a month: who paid what, each share, and where it went. */
export const usMonth = (input: {
  me: string
  month: string
  expenses: readonly SharedExpense[]
  categories: readonly MoneyCategory[]
}) => {
  const rows = inMonth(input.expenses, input.month)
  const usCategories = categoriesFor(input.categories, 'us')
  const known = new Set(usCategories.map(({ id }) => id))
  const spentBy = new Map<string | null, number>()
  for (const row of rows) {
    addTo(
      spentBy,
      row.categoryId !== null && known.has(row.categoryId) ? row.categoryId : null,
      row.amountCents,
    )
  }
  const sum = (pick: (expense: SharedExpense) => number) =>
    rows.reduce((total, row) => total + pick(row), 0)
  return {
    totalCents: sum((row) => row.amountCents),
    mePaidCents: sum((row) => (row.paidBy === input.me ? row.amountCents : 0)),
    partnerPaidCents: sum((row) => (row.paidBy === input.me ? 0 : row.amountCents)),
    myShareCents: sum((row) => shareOf(row, input.me)),
    /** True when every bill this month was split down the middle, so the screen can say 50/50. */
    isEvenSplit: rows.length > 0 && rows.every((row) => splitModeOf(row) === 'half'),
    bars: byMostSpent(barsFrom(usCategories, spentBy, 'No category')),
    expenses: byNewest(rows),
  }
}
