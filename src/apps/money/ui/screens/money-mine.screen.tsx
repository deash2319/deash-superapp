'use client'

import { LockIcon, PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { formatMoney } from '../../domain/money-amount.entity'
import { monthLabel } from '../../domain/money-month.entity'
import { needsCategory, type MoneyTransaction } from '../../domain/money-transaction.entity'
import { MoneyCategoriseSheet } from '../components/money-categorise-sheet.component'
import { MoneyCategoryBars } from '../components/money-category-bars.component'
import { MoneyInsights } from '../components/money-insights.component'
import { MoneyMonthSwitcher } from '../components/money-month-switcher.component'
import { MoneyStatementUpload } from '../components/money-statement-upload.component'
import { MoneyTransactionList } from '../components/money-transaction-list.component'
import {
  MoneyTransactionSheet,
  type TransactionSheetTarget,
} from '../components/money-transaction-sheet.component'
import { useMoneyStore } from '../hooks/use-money-store.hook'

/** Mine: what you spent this month, private to you, with your share of Us folded in. */
export const MoneyMineScreen = () => {
  const { data, month, thisMonth, today } = useMoneyStore()
  const [editing, setEditing] = useState<TransactionSheetTarget>(null)
  const [sorting, setSorting] = useState<MoneyTransaction | null>(null)
  const { mine } = data

  const open = (transaction: MoneyTransaction) =>
    needsCategory(transaction) ? setSorting(transaction) : setEditing(transaction)

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-1.5 type-caption">
          <LockIcon aria-hidden className="size-3.5" />
          Only you can see this
        </p>
        <MoneyMonthSwitcher />
      </header>

      <section aria-labelledby="money-mine-total" className="flex flex-col gap-1">
        <h1 id="money-mine-total" className="sr-only">
          Mine
        </h1>
        <p className="text-5xl font-semibold tracking-tight">{formatMoney(mine.totalCents)}</p>
        <p className="type-caption">
          Spent in {monthLabel(month, today)}, with your share of Us
          {mine.incomeCents > 0 ? ` · ${formatMoney(mine.incomeCents)} came in` : ''}
        </p>
      </section>

      <MoneyCategoryBars bars={mine.bars} label="Spending by category" />

      {month === thisMonth && <MoneyInsights insights={data.insights} />}

      <section aria-labelledby="money-mine-charges" className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h2 id="money-mine-charges" className="type-heading">
            Charges
          </h2>
          {mine.needsCategoryCount > 0 && (
            <span className="text-sm text-(--money-over)">{mine.needsCategoryCount} to sort</span>
          )}
        </div>
        <MoneyTransactionList transactions={mine.transactions} onOpen={open} />
      </section>

      <div className="flex flex-col gap-3">
        <Button size="block" onClick={() => setEditing('new')}>
          <PlusIcon aria-hidden />
          Add a charge
        </Button>
        <MoneyStatementUpload />
      </div>

      <MoneyTransactionSheet target={editing} onClose={() => setEditing(null)} />
      <MoneyCategoriseSheet transaction={sorting} onClose={() => setSorting(null)} />
    </div>
  )
}
