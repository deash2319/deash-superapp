'use client'

import { ListRow } from '@/lib/ui/list-row'
import { formatMoney } from '../../domain/money-amount.entity'
import { dayLabel } from '../../domain/money-month.entity'
import { withQueued, type QueuedBill } from '../../domain/money-bill-queue.entity'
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

/** What a bill typed here says until the database has it; null once it does. */
export const savingLine = (state: QueuedBill['state'] | null, needsSignIn: boolean) => {
  if (state === 'saving') return 'Saving'
  if (state === 'waiting') return needsSignIn ? 'Sign in again to save' : 'Waiting for signal'
  return state === 'refused' ? 'Not saved. Try again' : null
}

/** The month's shared bills, newest first. Either of you can open one to fix it. */
export const MoneyExpenseList = ({ expenses, onOpen }: MoneyExpenseListProps) => {
  const { data, queue, needsSignIn, month } = useMoneyStore()
  const { me } = useMoneyNames()
  const owesLine = useOwesLine()
  const nameOf = (categoryId: string | null) =>
    data.usCategories.find(({ id }) => id === categoryId)?.name ?? 'No category'

  const rows = withQueued(expenses, queue, { month, meId: me.id })
  if (rows.length === 0) {
    return <p className="type-caption">Nothing shared this month yet.</p>
  }
  return (
    <ul className="-mx-4 flex flex-col">
      {rows.map(({ expense, state }) => (
        <li key={expense.id}>
          <ListRow
            asChild
            title={expense.description}
            subtitle={[
              // First, as the end of a long line is cut off on a phone.
              ...[savingLine(state, needsSignIn)].filter((line) => line !== null),
              dayLabel(expense.spentOn),
              nameOf(expense.categoryId),
              ...(savingLine(state, needsSignIn) === null ? [owesLine(expense)] : []),
            ].join(' · ')}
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
