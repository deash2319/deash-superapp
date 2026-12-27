'use client'

import { ListRow } from '@/lib/ui/list-row'
import { formatMoney } from '../../domain/money-amount.entity'
import { dayLabel } from '../../domain/money-month.entity'
import type { SharedExpense } from '../../domain/money-shared-expense.entity'
import { formatPercent } from '../../domain/money-split.entity'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'

type MoneyExpenseListProps = {
  expenses: readonly SharedExpense[]
  onOpen: (expense: SharedExpense) => void
}

/** Who owes what on one bill, from the signed-in person's side. */
export const useOwesLine = () => {
  const { me, partner, nameOf } = useMoneyNames()
  return (expense: SharedExpense) => {
    const percent = expense.otherOwesPercent
    const share = percent === null ? '' : ` (${formatPercent(percent)})`
    const owed = `${formatMoney(expense.otherOwesCents, { exact: true })}${share}`
    if (expense.otherOwesCents === 0) return `${nameOf(expense.paidBy)} paid, nothing owed`
    if (expense.paidBy === me.id) return `You paid, ${partner?.name ?? 'they'} owes ${owed}`
    return `${nameOf(expense.paidBy)} paid, you owe ${owed}`
  }
}

/** The month's shared bills, newest first. Either of you can open one to fix it. */
export const MoneyExpenseList = ({ expenses, onOpen }: MoneyExpenseListProps) => {
  const { data } = useMoneyStore()
  const owesLine = useOwesLine()
  const nameOf = (categoryId: string | null) =>
    data.usCategories.find(({ id }) => id === categoryId)?.name ?? 'No category'

  if (expenses.length === 0) {
    return <p className="type-caption">Nothing shared this month yet.</p>
  }
  return (
    <ul className="-mx-4 flex flex-col">
      {expenses.map((expense) => (
        <li key={expense.id}>
          <ListRow
            asChild
            title={expense.description}
            subtitle={`${dayLabel(expense.spentOn)} · ${nameOf(expense.categoryId)} · ${owesLine(expense)}`}
            trailing={
              <span className="font-semibold">
                {formatMoney(expense.amountCents, { exact: true })}
              </span>
            }
          >
            <button type="button" onClick={() => onOpen(expense)} />
          </ListRow>
        </li>
      ))}
    </ul>
  )
}
