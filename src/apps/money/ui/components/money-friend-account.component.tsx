'use client'

import { CheckIcon, CopyIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { ListRow } from '@/lib/ui/list-row'
import { formatMoney } from '../../domain/money-amount.entity'
import type { FriendAccount, FriendBill } from '../../domain/money-friend.entity'
import { dayLabel, toDayKey } from '../../domain/money-month.entity'
import { useFriendPayment } from '../hooks/use-money-friend-payment.hook'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneyFriendPaymentSheet } from './money-friend-payment-sheet.component'
import { MoneyFriendReminderSheet } from './money-friend-reminder-sheet.component'
import { MoneySignedAmount } from './money-signed-amount.component'

const exact = (cents: number) => formatMoney(cents, { exact: true })

type MoneyFriendAccountProps = {
  account: FriendAccount
  onOpenBill: (bill: FriendBill) => void
}

/** Where a friend and one of you stand: what is owed, every open bill, and what was paid. */
export const MoneyFriendAccount = ({ account, onOpenBill }: MoneyFriendAccountProps) => {
  const { today, data } = useMoneyStore()
  const { me, nameOf } = useMoneyNames()
  const { isBusy, record, undo } = useFriendPayment(account)
  const [sheet, setSheet] = useState<'payment' | 'reminder' | null>(null)
  const { friend, memberId, netCents, open, adjustmentCents, payments } = account
  const isMine = memberId === me.id
  const member = isMine ? 'you' : nameOf(memberId)
  const Member = isMine ? 'You' : member
  const payerName = ({ payer }: FriendBill) =>
    payer.kind === 'member'
      ? payer.id === me.id
        ? 'you'
        : nameOf(payer.id)
      : (data.friends.friends.find(({ id }) => id === payer.id)?.name ?? 'a friend')

  const headline =
    netCents > 0
      ? `${friend.name} owes ${member}`
      : netCents < 0
        ? `${Member} ${isMine ? 'owe' : 'owes'} ${friend.name}`
        : `${friend.name} and ${member}`

  const undoPayment = (id: string, amountCents: number) => {
    const question = `Undo this payment of ${exact(amountCents)}? What it settled is open again.`
    if (window.confirm(question)) void undo(id)
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <p>
          <span className="block type-caption">{headline}</span>
          <span className="block text-3xl font-semibold tracking-tight">
            {netCents === 0 && open.length === 0 ? 'All settled' : exact(Math.abs(netCents))}
          </span>
        </p>
        <div className="flex gap-3">
          {netCents !== 0 && (
            <Button className="min-w-0 flex-1" onClick={() => setSheet('payment')}>
              {netCents > 0 ? 'Mark as paid' : isMine ? 'I paid' : `${member} paid`}
            </Button>
          )}
          {netCents === 0 && open.length > 0 && (
            <Button
              className="min-w-0 flex-1"
              disabled={isBusy}
              onClick={() =>
                record({ id: crypto.randomUUID(), amountCents: 0, paidOn: toDayKey(today) })
              }
            >
              Mark as settled
            </Button>
          )}
          {isMine && netCents > 0 && (
            <Button
              variant="secondary"
              className="min-w-0 flex-1"
              onClick={() => setSheet('reminder')}
            >
              <CopyIcon aria-hidden />
              Reminder
            </Button>
          )}
        </div>
      </div>

      {(open.length > 0 || adjustmentCents !== 0) && (
        <section aria-label={`Not settled with ${member}`} className="flex flex-col gap-1">
          <h3 className="type-caption font-medium">Not settled</h3>
          <ul className="-mx-4 flex flex-col">
            {open.map(({ bill, share, cents }) => (
              <li key={share.id}>
                <ListRow
                  asChild
                  title={bill.description}
                  subtitle={`${dayLabel(bill.spentOn)} · ${payerName(bill)} paid`}
                  trailing={<MoneySignedAmount cents={cents} />}
                >
                  <button type="button" onClick={() => onOpenBill(bill)} />
                </ListRow>
              </li>
            ))}
            {adjustmentCents !== 0 && (
              <li>
                <ListRow
                  title="Adjustments"
                  subtitle="Part payments, and changes to settled bills"
                  trailing={<MoneySignedAmount cents={adjustmentCents} />}
                />
              </li>
            )}
          </ul>
        </section>
      )}

      {payments.length > 0 && (
        <section aria-label={`Paid with ${member}`} className="flex flex-col gap-1">
          <h3 className="type-caption font-medium">Paid</h3>
          <ul className="-mx-4 flex flex-col">
            {payments.map(({ payment, settledCount }) => {
              const title =
                payment.direction === 'to-member'
                  ? `${friend.name} paid ${member}`
                  : `${Member} paid ${friend.name}`
              const bills = settledCount === 1 ? '1 bill' : `${settledCount} bills`
              return (
                <li key={payment.id}>
                  <ListRow
                    leading={<CheckIcon aria-hidden className="size-5 shrink-0 text-primary" />}
                    title={payment.amountCents === 0 ? 'Settled, nothing to pay' : title}
                    subtitle={`${dayLabel(payment.paidOn)}${settledCount === 0 ? '' : ` · ${bills}`}`}
                    trailing={
                      <span className="flex items-center gap-1">
                        <span className="font-semibold">{exact(payment.amountCents)}</span>
                        <Button
                          variant="ghost"
                          className="-mr-3 px-3 text-sm text-primary"
                          disabled={isBusy}
                          aria-label={`Undo the payment of ${exact(payment.amountCents)}`}
                          onClick={() => undoPayment(payment.id, payment.amountCents)}
                        >
                          Undo
                        </Button>
                      </span>
                    }
                  />
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <MoneyFriendPaymentSheet
        account={account}
        isOpen={sheet === 'payment'}
        onClose={() => setSheet(null)}
      />
      {isMine && (
        <MoneyFriendReminderSheet
          account={account}
          isOpen={sheet === 'reminder'}
          onClose={() => setSheet(null)}
        />
      )}
    </div>
  )
}
