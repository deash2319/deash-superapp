'use client'

import { ListRow } from '@/lib/ui/list-row'
import { formatMoney } from '../../domain/money-amount.entity'
import { dayHeading, monthLabel } from '../../domain/money-month.entity'
import { refusedElsewhere, withQueued, type QueuedBill } from '../../domain/money-bill-queue.entity'
import {
  byCategory,
  byDay,
  spentByCategory,
  type MonthView,
} from '../../domain/money-month-view.entity'
import type { SharedExpense } from '../../domain/money-shared-expense.entity'
import { formatPercent } from '../../domain/money-split.entity'
import { UNSORTED_NAME } from '../../domain/money.constants'
import type { QueueBlock } from '../hooks/use-money-bill-queue.hook'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneyBillRow } from './money-bill-row.component'
import { MoneyBubbles } from './money-bubbles.component'
import { CategoryTotal } from './money-category-bars.component'

type MoneyExpenseListProps = {
  expenses: readonly SharedExpense[]
  view: MonthView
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
export const savingLine = (state: QueuedBill['state'] | null, blockedBy: QueueBlock | null) => {
  if (state === 'saving') return 'Saving'
  if (state === 'waiting') {
    if (blockedBy === 'sign-in') return 'Sign in again to save'
    return blockedBy === 'reload' ? 'Open Money again to save' : 'Waiting for signal'
  }
  return state === 'refused' ? 'Not saved. Try again' : null
}

/**
 * The month's shared bills, by day, by category, or by day under a bubble for each category.
 * Either of you can open one to fix it.
 */
export const MoneyExpenseList = ({ expenses, view, onOpen }: MoneyExpenseListProps) => {
  const { data, queue, blockedBy, month, setMonth, today } = useMoneyStore()
  const { me } = useMoneyNames()

  const rows = withQueued(expenses, queue, { month, meId: me.id })
  const elsewhere = refusedElsewhere(queue, month)
  if (rows.length === 0 && elsewhere.length === 0) {
    return <p className="type-caption">Nothing shared this month yet.</p>
  }

  const list = (bills: typeof rows) => (
    <ul className="-mx-4 flex flex-col">
      {bills.map(({ expense, state }) => {
        const saving = savingLine(state, blockedBy)
        return (
          <li key={expense.id}>
            <MoneyBillRow
              expense={expense}
              line={saving && <span className="text-(--app-link)">{saving}</span>}
              onOpen={() => onOpen(expense)}
            />
          </li>
        )
      })}
    </ul>
  )
  const sections =
    view === 'category'
      ? byCategory(rows, data.usCategories).map(({ big, totalCents, rows: bills }) => ({
          key: big?.id ?? UNSORTED_NAME,
          heading: (
            <CategoryTotal
              isExact
              bar={{
                id: big?.id ?? UNSORTED_NAME,
                name: big?.name ?? UNSORTED_NAME,
                spentCents: totalCents,
                budgetCents: big?.monthlyBudgetCents ?? null,
              }}
            />
          ),
          bills,
        }))
      : byDay(rows).map(({ day, rows: bills }) => ({
          key: day,
          heading: <span className="type-caption font-medium">{dayHeading(day, today)}</span>,
          bills,
        }))

  return (
    <div className="flex flex-col gap-4">
      {elsewhere.length > 0 && (
        <ul className="-mx-4 flex flex-col">
          {elsewhere.map((bill) => (
            <li key={bill.id}>
              <ListRow
                asChild
                title={bill.description}
                subtitle={`Not saved · See it in ${monthLabel(bill.month, today)}`}
              >
                <button type="button" onClick={() => setMonth(bill.month)} />
              </ListRow>
            </li>
          ))}
        </ul>
      )}
      {view === 'bubbles' && <MoneyBubbles spent={spentByCategory(rows, data.usCategories)} />}
      {sections.map(({ key, heading, bills }) => (
        <section key={key} className="flex flex-col gap-1">
          <h3>{heading}</h3>
          {bills.length > 0 && list(bills)}
        </section>
      ))}
    </div>
  )
}
