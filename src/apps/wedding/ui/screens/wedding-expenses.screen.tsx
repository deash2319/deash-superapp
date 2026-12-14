'use client'

import { BellIcon } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { EmptyState } from '@/lib/ui/states'
import { cn } from '@/lib/utils'
import { CATEGORIES, CATEGORY_LABELS, type Category } from '../../domain/wedding.constants'
import { formatMoney } from '../../domain/wedding-amount.entity'
import {
  dueSoon,
  paymentStatus,
  paymentStatusLabel,
  sortExpenses,
} from '../../domain/wedding-expense.entity'
import { budgetSummary } from '../../domain/wedding-summary.entity'
import { WeddingAddLink } from '../components/wedding-add-button.component'
import { WeddingChoice } from '../components/wedding-choice.component'
import { WeddingPageHeader } from '../components/wedding-page-header.component'
import { WeddingSummaryBand } from '../components/wedding-summary-band.component'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'

type Filter = 'all' | Category

/** "of $8,000 budget · $2,520 left", "… · $330 over", or a nudge to set one. */
export const budgetLine = (budgetCents: number | null, leftCents: number | null) => {
  if (budgetCents === null || leftCents === null) return 'No budget set yet'
  const rest = leftCents < 0 ? `${formatMoney(-leftCents)} over` : `${formatMoney(leftCents)} left`
  return `of ${formatMoney(budgetCents)} budget · ${rest}`
}

/** Money spent against the budget, payments due soon, then every payment by category. */
export const WeddingExpensesScreen = () => {
  const { data, today } = useWeddingStore()
  const [filter, setFilter] = useState<Filter>('all')
  const budget = budgetSummary(data.expenses, data.settings.budgetCents)
  const soon = dueSoon(data.expenses, today)
  const next = soon[0]
  const shown = sortExpenses(
    filter === 'all' ? data.expenses : data.expenses.filter((each) => each.category === filter),
  )

  return (
    <main className="flex flex-1 flex-col">
      <WeddingPageHeader
        kicker="Our wedding"
        title="Expenses"
        action={<WeddingAddLink href="/wedding/expenses/new">+ Add expense</WeddingAddLink>}
      />
      <div className="flex flex-col px-6">
        <section aria-label="Budget" className="pb-3">
          <p className="wedding-display text-5xl leading-none font-semibold">
            {formatMoney(budget.paidCents)}
            <span className="ml-2 font-sans text-base font-normal text-muted-foreground">
              spent
            </span>
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {budgetLine(budget.budgetCents, budget.leftCents)}
          </p>
        </section>

        {next && (
          <p
            role="status"
            className="mb-3 flex items-start gap-2 rounded-2xl bg-(--wedding-earth)/10 px-4 py-3 text-sm"
          >
            <BellIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-(--wedding-earth)" />
            <span>
              {`${next.description}, ${formatMoney(next.amountCents)}, is ${paymentStatusLabel(
                paymentStatus(next, today),
              ).toLowerCase()}`}
              {soon.length > 1 && ` · ${soon.length - 1} more due soon`}
            </span>
          </p>
        )}

        <div
          role="group"
          aria-label="Show"
          className="-mx-6 flex gap-2 overflow-x-auto px-6 pb-3 [scrollbar-width:none]"
        >
          {(['all', ...CATEGORIES] as const).map((each) => (
            <WeddingChoice
              key={each}
              size="chip"
              pressed={filter === each}
              onClick={() => setFilter(each)}
            >
              {each === 'all' ? 'All' : CATEGORY_LABELS[each]}
            </WeddingChoice>
          ))}
        </div>

        {shown.length === 0 ? (
          <EmptyState
            title={filter === 'all' ? 'Nothing spent yet' : 'Nothing here yet'}
            message="Add a payment to start tracking the budget."
          />
        ) : (
          <ul aria-label="Payments" className="flex flex-col">
            {shown.map((expense) => {
              const status = paymentStatus(expense, today)
              return (
                <li key={expense.id} className="border-b">
                  <Link
                    href={`/wedding/expenses/${expense.id}`}
                    className="flex min-h-14 items-center gap-3 py-2.5"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{expense.description}</span>
                      <span className="block text-[13px] text-muted-foreground">
                        {CATEGORY_LABELS[expense.category]}
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="block font-semibold">
                        {formatMoney(expense.amountCents)}
                      </span>
                      <span
                        className={cn(
                          'block text-[13px]',
                          status.kind === 'paid' ? 'text-primary' : 'text-(--wedding-earth)',
                        )}
                      >
                        {paymentStatusLabel(status)}
                      </span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </div>
      <WeddingSummaryBand
        label="Money totals"
        items={[
          { value: formatMoney(budget.paidCents), label: 'Paid' },
          { value: formatMoney(budget.toPayCents), label: 'Still to pay' },
        ]}
      />
    </main>
  )
}
