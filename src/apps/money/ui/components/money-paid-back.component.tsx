'use client'

import { formatMoney } from '../../domain/money-amount.entity'
import { dayLabel } from '../../domain/money-month.entity'
import type { Settlement, SharedExpense } from '../../domain/money-shared-expense.entity'
import type { PaidBack } from '../../domain/money-us-review.entity'
import { useSettleUp } from '../hooks/use-money-settle-up.hook'
import { useMoneyNames } from '../hooks/use-money-store.hook'
import { MoneyPaymentRow } from './money-payment-row.component'
import { useOwesLine } from './money-expense-list.component'

const exact = (cents: number) => formatMoney(cents, { exact: true })

type MoneyPaidBackProps = {
  payments: readonly PaidBack[]
  onOpenBill: (bill: SharedExpense) => void
}

/** What was paid back between the two of you. Either of you can undo one recorded by mistake. */
export const MoneyPaidBack = ({ payments, onOpenBill }: MoneyPaidBackProps) => {
  const { nameOf } = useMoneyNames()
  const { isBusy, undo } = useSettleUp()
  const owesLine = useOwesLine()

  const titleOf = ({ fromId, toId }: Settlement) => {
    const to = nameOf(toId)
    return `${nameOf(fromId)} paid ${to === 'You' ? 'you' : to}`
  }
  const askUndo = ({ id, amountCents }: Settlement) => {
    const question = `Undo this payment of ${exact(amountCents)}? What it settled is open again.`
    if (window.confirm(question)) void undo(id)
  }

  return (
    <ul className="flex flex-col">
      {payments.map(({ settlement, bills }) => (
        <li key={settlement.id}>
          <MoneyPaymentRow
            title={titleOf(settlement)}
            amountCents={settlement.amountCents}
            paidOn={settlement.settledOn}
            settled={bills.map((bill) => ({
              id: bill.id,
              title: bill.description,
              subtitle: `${dayLabel(bill.spentOn)} · ${owesLine(bill)}`,
              amount: <span className="font-semibold">{exact(bill.amountCents)}</span>,
              onOpen: () => onOpenBill(bill),
            }))}
            isBusy={isBusy}
            onUndo={() => askUndo(settlement)}
          />
        </li>
      ))}
    </ul>
  )
}
