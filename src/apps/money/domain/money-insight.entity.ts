import { formatMoney } from './money-amount.entity'
import { categoriesFor, type MoneyCategory } from './money-category.entity'
import { merchantKey } from './money-merchant-rule.entity'
import { monthLabel, shiftMonth } from './money-month.entity'
import {
  inMonth,
  needsCategory,
  spendCents,
  type MoneyTransaction,
} from './money-transaction.entity'
import { INSIGHT_RISE_CENTS, MAX_INSIGHTS, REPEAT_CHARGE_MONTHS } from './money.constants'

export type MoneyInsight = {
  kind: 'over-budget' | 'rise' | 'needs-category' | 'repeat'
  text: string
  categoryId: string | null
}

const spentByCategory = (rows: readonly MoneyTransaction[]) => {
  const totals = new Map<string, number>()
  for (const row of rows) {
    if (row.categoryId === null) continue
    totals.set(row.categoryId, (totals.get(row.categoryId) ?? 0) + spendCents(row))
  }
  return totals
}

/** Charges with the same merchant and amount in each of the last few months, such as subscriptions. */
export const repeatCharges = (transactions: readonly MoneyTransaction[], month: string) => {
  const months = Array.from({ length: REPEAT_CHARGE_MONTHS }, (_, back) => shiftMonth(month, -back))
  const keyOf = (row: MoneyTransaction) => `${merchantKey(row.description)}|${row.amountCents}`
  const [current = new Map<string, MoneyTransaction>(), ...earlier] = months.map(
    (key) =>
      new Map(
        inMonth(transactions, key)
          .filter((row) => row.kind === 'spend')
          .map((row) => [keyOf(row), row]),
      ),
  )
  return [...current.entries()]
    .filter(([key]) => !key.startsWith('|') && earlier.every((seen) => seen.has(key)))
    .map(([, row]) => row)
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

/**
 * The "Worth a look" card in Mine: at most a few short tips, most useful first.
 * Over budget, then the biggest rise on last month, then charges to sort, then repeat charges.
 */
export const mineInsights = (input: {
  me: string
  month: string
  today: Date
  transactions: readonly MoneyTransaction[]
  categories: readonly MoneyCategory[]
}): MoneyInsight[] => {
  const own = input.transactions.filter((row) => row.ownerId === input.me)
  const thisMonth = inMonth(own, input.month)
  const lastMonthKey = shiftMonth(input.month, -1)
  const now = spentByCategory(thisMonth)
  const before = spentByCategory(inMonth(own, lastMonthKey))
  const categories = categoriesFor(input.categories, { ownerId: input.me })

  const overBudget = categories
    .filter((category) => category.monthlyBudgetCents !== null)
    .map((category) => ({
      category,
      over: (now.get(category.id) ?? 0) - (category.monthlyBudgetCents ?? 0),
    }))
    .filter(({ over }) => over > 0)
    .sort((a, b) => b.over - a.over)
    .map(({ category, over }): MoneyInsight => {
      const budget = formatMoney(category.monthlyBudgetCents ?? 0)
      const text = `${category.name} is ${formatMoney(over)} over its ${budget} budget.`
      return { kind: 'over-budget', text, categoryId: category.id }
    })

  const rises = categories
    .map((category) => ({
      category,
      rise: (now.get(category.id) ?? 0) - (before.get(category.id) ?? 0),
    }))
    .filter(
      ({ category, rise }) =>
        rise >= INSIGHT_RISE_CENTS && !overBudget.some((tip) => tip.categoryId === category.id),
    )
    .sort((a, b) => b.rise - a.rise)
    .slice(0, 1)
    .map(({ category, rise }): MoneyInsight => {
      const since = monthLabel(lastMonthKey, input.today)
      const text = `${category.name} is up ${formatMoney(rise)} on ${since}.`
      return { kind: 'rise', text, categoryId: category.id }
    })

  const tips: MoneyInsight[] = [...overBudget, ...rises]
  const loose = thisMonth.filter(needsCategory).length
  if (loose > 0) {
    const text = `${plural(loose, 'charge needs', 'charges need')} a category.`
    tips.push({ kind: 'needs-category', text, categoryId: null })
  }

  const repeats = repeatCharges(own, input.month)
  if (repeats.length > 0) {
    const count = plural(repeats.length, 'charge repeats', 'charges repeat')
    const names = repeats.slice(0, 3).map(({ description }) => description)
    const pronoun = repeats.length === 1 ? 'it' : 'them'
    const text = `${count} every month (${names.join(', ')}). Still using ${pronoun}?`
    tips.push({ kind: 'repeat', text, categoryId: null })
  }

  return tips.slice(0, MAX_INSIGHTS)
}
