'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { ListRow } from '@/lib/ui/list-row'
import { formatMoney } from '../../domain/money-amount.entity'
import { dayLabel } from '../../domain/money-month.entity'
import { formatPercent, restOf } from '../../domain/money-split.entity'
import type { ReviewBill, ReviewGroup } from '../../domain/money-us-review.entity'
import {
  MoneyExpenseSheet,
  type ExpenseSheetTarget,
} from '../components/money-expense-sheet.component'
import { MoneyPageHeader } from '../components/money-page-header.component'
import { MoneySettleSheet } from '../components/money-settle-sheet.component'
import { MoneySignedAmount } from '../components/money-signed-amount.component'
import { MoneyStickyAction } from '../components/money-sticky-action.component'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'
import { MONEY_PATHS } from '../money-paths.constants'

const exact = (cents: number) => formatMoney(cents, { exact: true })
const countBills = (count: number) => (count === 1 ? '1 bill' : `${count} bills`)

/** What a group of bills has in common. */
export const groupName = (
  { kind, myPercent }: Pick<ReviewGroup, 'kind' | 'myPercent'>,
  other: string,
) => {
  if (kind === 'items') return 'By item'
  if (myPercent === null) return 'Exact amounts'
  if (myPercent === 50) return '50/50'
  return `You ${formatPercent(myPercent)} / ${other} ${formatPercent(restOf(myPercent))}`.replaceAll(
    '%',
    '',
  )
}

/** Who owes what for one bill, in as few words as fit beside it. */
export const owedWords = (owedCents: number, other: string) => {
  if (owedCents === 0) return 'nothing owed'
  return owedCents > 0 ? `${other} owes ${exact(owedCents)}` : `you owe ${exact(-owedCents)}`
}

/** Every bill that is not settled, to check how each was split before settling up. */
export const MoneySettleScreen = () => {
  const { data, queue } = useMoneyStore()
  const { partner } = useMoneyNames()
  const router = useRouter()
  const [expense, setExpense] = useState<ExpenseSheetTarget>(null)
  const [isSettling, setIsSettling] = useState(false)
  const { balanceCents, review } = data
  const other = partner?.name ?? 'your partner'
  const back = { href: MONEY_PATHS.record, label: 'Record' }
  const unsaved = queue.filter(({ state }) => state !== 'saved').length

  const row = ({ expense: bill, owedCents }: ReviewBill) => (
    <li key={bill.id}>
      <ListRow
        asChild
        title={bill.description}
        subtitle={`${dayLabel(bill.spentOn)} · ${owedWords(owedCents, other)}`}
        isSubtitleWhole
        trailing={<span className="font-semibold">{exact(bill.amountCents)}</span>}
      >
        <button type="button" onClick={() => setExpense(bill)} />
      </ListRow>
    </li>
  )

  if (review.openIds.length === 0 && balanceCents === 0) {
    return (
      <div className="flex flex-col gap-4">
        <MoneyPageHeader title={`Settle with ${other}`} back={back} />
        <p>There is nothing to settle. You and {other} are even.</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <MoneyPageHeader title={`Settle with ${other}`} back={back} />
        {review.groups.length > 0 && (
          <p className="type-caption">Check each split. Tap a bill to fix it.</p>
        )}
      </div>

      {review.groups.map((group) => {
        const name = groupName(group, other)
        return (
          <Card key={group.key} as="section" aria-label={name} className="flex flex-col py-2">
            <h2 className="flex items-baseline gap-2 px-4 py-2">
              <span className="font-semibold">{name}</span>{' '}
              <span className="type-caption">{countBills(group.bills.length)}</span>{' '}
              <span className="ml-auto font-semibold">{exact(group.totalCents)}</span>
            </h2>
            <ul className="flex flex-col">{group.bills.map(row)}</ul>
          </Card>
        )
      })}

      {review.adjustmentCents !== 0 && (
        <Card as="section" aria-label="Adjustments" className="py-2">
          <ListRow
            title="Adjustments"
            subtitle="Part payments, and changes to settled bills"
            trailing={<MoneySignedAmount cents={review.adjustmentCents} />}
          />
        </Card>
      )}
      {review.unsortedCount > 0 && (
        <p className="type-caption">
          Needs sorting: {countBills(review.unsortedCount)} with no category, counted above already.
        </p>
      )}

      <p role="status" className="type-caption">
        {unsaved > 0 &&
          `${countBills(unsaved)} not saved yet. You can settle once ${unsaved === 1 ? 'it is' : 'they are'} in.`}
      </p>
      <MoneyStickyAction>
        <Button size="block" disabled={unsaved > 0} onClick={() => setIsSettling(true)}>
          {balanceCents === 0 ? 'Settle up' : `Settle up ${exact(Math.abs(balanceCents))}`}
        </Button>
      </MoneyStickyAction>

      <MoneyExpenseSheet target={expense} onClose={() => setExpense(null)} />
      <MoneySettleSheet
        isOpen={isSettling}
        onClose={() => setIsSettling(false)}
        onSettled={() => {
          // This page is kept as it is for the next visit, which starts with the bills.
          setIsSettling(false)
          router.push(MONEY_PATHS.record)
        }}
      />
    </div>
  )
}
