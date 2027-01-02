'use client'

import { PlusIcon, UsersIcon } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { StatTile } from '@/lib/ui/stat-tile'
import { EmptyState } from '@/lib/ui/states'
import { formatMoney } from '../../domain/money-amount.entity'
import type { Pot } from '../../domain/money-pot.entity'
import type { SharedExpense } from '../../domain/money-shared-expense.entity'
import { MoneyExpenseList } from '../components/money-expense-list.component'
import {
  MoneyExpenseSheet,
  type ExpenseSheetTarget,
} from '../components/money-expense-sheet.component'
import { MoneyMonthSwitcher } from '../components/money-month-switcher.component'
import { MoneyPotCard } from '../components/money-pot-card.component'
import { MoneyPotSheet, type PotSheetTarget } from '../components/money-pot-sheet.component'
import { MoneyPaidBack } from '../components/money-paid-back.component'
import { MoneyStickyAction } from '../components/money-sticky-action.component'
import { MoneyViewToggle, VIEWS } from '../components/money-view-toggle.component'
import { MoneyUsSwitch } from '../components/money-us-switch.component'
import { useMonthView } from '../hooks/use-money-month-view.hook'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'
import { MONEY_PATHS } from '../money-paths.constants'

/** The headline: who owes whom, across every month. */
export const balanceWords = (balanceCents: number, other: string) => {
  const amount = formatMoney(Math.abs(balanceCents), { exact: true })
  if (balanceCents > 0) return { who: `${other} owes you`, amount }
  if (balanceCents < 0) return { who: `You owe ${other}`, amount }
  return { who: `You and ${other} are`, amount: 'Even' }
}

/** Record: what the two of you shared, who owes whom, and what you're saving for. */
export const MoneyRecordScreen = () => {
  const { data } = useMoneyStore()
  const { partner } = useMoneyNames()
  const [expense, setExpense] = useState<ExpenseSheetTarget>(null)
  const [pot, setPot] = useState<PotSheetTarget>(null)
  const { view, setView } = useMonthView()
  const { us, review, paidBack } = data

  if (!partner) {
    return (
      <div className="flex flex-col gap-6">
        <MoneyUsSwitch />
        <EmptyState
          icon={<UsersIcon aria-hidden />}
          title="Us needs two of you"
          message="Once your partner joins the household, what you share shows here."
        />
      </div>
    )
  }

  const { who, amount } = balanceWords(data.balanceCents, partner.name)
  const paid = [
    { label: 'You paid', cents: us.mePaidCents },
    { label: `${partner.name} paid`, cents: us.partnerPaidCents },
    { label: us.isEvenSplit ? 'Total, split 50/50' : 'Total', cents: us.totalCents },
  ]

  return (
    <div className="flex flex-col gap-6">
      <MoneyUsSwitch />
      <div className="flex items-center justify-between gap-3">
        <h1 className="min-w-0">
          <span className="block type-caption">{who}</span>{' '}
          <span className="block text-3xl font-semibold tracking-tight">{amount}</span>
        </h1>
        {(data.balanceCents !== 0 || review.openIds.length > 0) && (
          <Button asChild variant="secondary" className="px-5">
            <Link href={MONEY_PATHS.settle}>Settle</Link>
          </Button>
        )}
      </div>

      <section aria-label="Shared bills" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <MoneyMonthSwitcher viewWords={VIEWS[view].words} />
          <MoneyViewToggle value={view} onChange={setView} />
        </div>
        <MoneyExpenseList
          expenses={us.expenses}
          view={view}
          onOpen={(chosen: SharedExpense) => setExpense(chosen)}
        />
      </section>

      {/* Side by side, or on two lines where the amounts are too long for that. */}
      {us.totalCents > 0 && (
        <dl className="flex flex-wrap gap-2">
          {paid.map(({ label, cents }) => (
            <StatTile
              key={label}
              label={label}
              value={formatMoney(cents)}
              className="min-w-min flex-1"
            />
          ))}
        </dl>
      )}

      <section aria-labelledby="money-record-pots" className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 id="money-record-pots" className="type-heading">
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

      {paidBack.length > 0 && (
        <section aria-labelledby="money-record-paid" className="flex flex-col gap-1">
          <h2 id="money-record-paid" className="type-heading">
            Paid back
          </h2>
          <MoneyPaidBack payments={paidBack} onOpenBill={setExpense} />
        </section>
      )}

      <MoneyStickyAction>
        <Button size="block" onClick={() => setExpense('new')}>
          <PlusIcon aria-hidden />
          Add a bill
        </Button>
      </MoneyStickyAction>

      <MoneyExpenseSheet target={expense} onClose={() => setExpense(null)} />
      <MoneyPotSheet target={pot} onClose={() => setPot(null)} />
    </div>
  )
}
