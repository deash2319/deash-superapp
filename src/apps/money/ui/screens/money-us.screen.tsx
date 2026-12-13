'use client'

import { PlusIcon, UsersIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { EmptyState } from '@/lib/ui/states'
import { formatMoney } from '../../domain/money-amount.entity'
import { dayLabel, monthLabel } from '../../domain/money-month.entity'
import type { Pot } from '../../domain/money-pot.entity'
import type { SharedExpense } from '../../domain/money-shared-expense.entity'
import { MoneyCategoryBars } from '../components/money-category-bars.component'
import { MoneyExpenseList } from '../components/money-expense-list.component'
import {
  MoneyExpenseSheet,
  type ExpenseSheetTarget,
} from '../components/money-expense-sheet.component'
import { MoneyMonthSwitcher } from '../components/money-month-switcher.component'
import { MoneyPotCard } from '../components/money-pot-card.component'
import { MoneyPotSheet, type PotSheetTarget } from '../components/money-pot-sheet.component'
import { MoneySettleSheet } from '../components/money-settle-sheet.component'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'

/** The headline: who owes whom, across every month. */
export const balanceHeadline = (balanceCents: number, other: string) => {
  if (balanceCents > 0) return `${other} owes you ${formatMoney(balanceCents)}`
  if (balanceCents < 0) return `You owe ${other} ${formatMoney(-balanceCents)}`
  return `You and ${other} are even`
}

/** Us: what the two of you shared this month, who owes whom, and what you're saving for. */
export const MoneyUsScreen = () => {
  const { data, month, today } = useMoneyStore()
  const { partner, nameOf } = useMoneyNames()
  const [expense, setExpense] = useState<ExpenseSheetTarget>(null)
  const [pot, setPot] = useState<PotSheetTarget>(null)
  const [isSettling, setIsSettling] = useState(false)
  const { us } = data

  if (!partner) {
    return (
      <EmptyState
        icon={<UsersIcon aria-hidden />}
        title="Us needs two of you"
        message="Once your partner joins the household, what you share shows here."
      />
    )
  }

  const paid = [
    { label: 'You paid', cents: us.mePaidCents },
    { label: `${partner.name} paid`, cents: us.partnerPaidCents },
    { label: us.isEvenSplit ? 'Total, split 50/50' : 'Total', cents: us.totalCents },
  ]

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-1.5 type-caption">
          <UsersIcon aria-hidden className="size-3.5" />
          You and {partner.name} see this
        </p>
        <MoneyMonthSwitcher />
      </header>

      <section aria-labelledby="money-us-balance" className="flex flex-col gap-3">
        <h1 id="money-us-balance" className="text-3xl font-semibold tracking-tight">
          {balanceHeadline(data.balanceCents, partner.name)}
        </h1>
        <dl className="grid grid-cols-3 gap-2">
          {paid.map(({ label, cents }) => (
            <div key={label} className="flex flex-col rounded-lg bg-card p-3">
              <dt className="type-caption">{label}</dt>
              <dd className="font-semibold">{formatMoney(cents)}</dd>
            </div>
          ))}
        </dl>
        <p className="type-caption">{monthLabel(month, today)}. The balance counts every month.</p>
        {data.balanceCents !== 0 && (
          <Button variant="secondary" size="block" onClick={() => setIsSettling(true)}>
            Settle up
          </Button>
        )}
      </section>

      <MoneyCategoryBars bars={us.bars} label="Shared spending by category" />

      <section aria-labelledby="money-us-pots" className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 id="money-us-pots" className="type-heading">
            Saving for
          </h2>
          <Button variant="ghost" onClick={() => setPot('new')}>
            <PlusIcon aria-hidden />
            New pot
          </Button>
        </div>
        {data.pots.length === 0 && (
          <p className="type-caption">Start a pot for something you are saving towards.</p>
        )}
        {data.pots.map(({ pot: item, progress }) => (
          <MoneyPotCard
            key={item.id}
            pot={item}
            progress={progress}
            onEdit={(chosen: Pot) => setPot(chosen)}
          />
        ))}
      </section>

      <section aria-labelledby="money-us-expenses" className="flex flex-col gap-2">
        <h2 id="money-us-expenses" className="type-heading">
          Shared this month
        </h2>
        <MoneyExpenseList
          expenses={us.expenses}
          onOpen={(chosen: SharedExpense) => setExpense(chosen)}
        />
      </section>

      <Button size="block" onClick={() => setExpense('new')}>
        <PlusIcon aria-hidden />
        Add shared expense
      </Button>

      {data.settlements.length > 0 && (
        <section aria-labelledby="money-us-settled" className="flex flex-col gap-1">
          <h2 id="money-us-settled" className="type-heading">
            Paid back
          </h2>
          <ul className="flex flex-col gap-1 text-sm">
            {data.settlements.slice(0, 5).map((settlement) => (
              <li key={settlement.id}>
                {dayLabel(settlement.settledOn)}: {nameOf(settlement.fromId)} paid{' '}
                {nameOf(settlement.toId) === 'You' ? 'you' : nameOf(settlement.toId)}{' '}
                {formatMoney(settlement.amountCents, { exact: true })}
              </li>
            ))}
          </ul>
        </section>
      )}

      <MoneyExpenseSheet target={expense} onClose={() => setExpense(null)} />
      <MoneyPotSheet target={pot} onClose={() => setPot(null)} />
      <MoneySettleSheet open={isSettling} onClose={() => setIsSettling(false)} />
    </div>
  )
}
