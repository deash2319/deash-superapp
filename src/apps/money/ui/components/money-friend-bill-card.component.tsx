'use client'

import { CheckIcon } from 'lucide-react'
import { Card } from '@/lib/ui/card'
import { formatMoney } from '../../domain/money-amount.entity'
import {
  leftOnBill,
  leftToPay,
  overpaidBy,
  totalOfBill,
  type FriendBill,
  type FriendShare,
} from '../../domain/money-friend.entity'
import { dayLabel } from '../../domain/money-month.entity'
import { useMoneyNames } from '../hooks/use-money-store.hook'

const exact = (cents: number) => formatMoney(cents, { exact: true })

/** Where one friend stands: nothing paid, part, all, or too much. */
export const paidLine = (share: FriendShare) => {
  const over = overpaidBy(share)
  if (over > 0) return `Paid ${exact(share.paidCents)}, ${exact(over)} too much`
  if (leftToPay(share) === 0) return `Paid all ${exact(share.owesCents)}`
  if (share.paidCents === 0) return `Has not paid ${exact(share.owesCents)}`
  return `Paid ${exact(share.paidCents)} of ${exact(share.owesCents)}`
}

type MoneyFriendBillCardProps = {
  bill: FriendBill
  onEdit: (bill: FriendBill) => void
  onPay: (target: { billId: string; shareId: string }) => void
}

/** One bill friends are paying back, with everyone on it. Tap a name to record a payment. */
export const MoneyFriendBillCard = ({ bill, onEdit, onPay }: MoneyFriendBillCardProps) => {
  const { me, nameOf } = useMoneyNames()
  const to = bill.owedTo === me.id ? 'you' : nameOf(bill.owedTo)
  const left = leftOnBill(bill)
  return (
    <Card as="section" aria-label={bill.description} className="flex flex-col gap-2 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold break-words">{bill.description}</h3>
          <p className="type-caption">
            {dayLabel(bill.spentOn)} · {exact(totalOfBill(bill))} to {to}
          </p>
          {bill.note && <p className="type-caption break-words">{bill.note}</p>}
        </div>
        <button
          type="button"
          className="min-h-11 shrink-0 px-2 text-sm text-primary underline"
          onClick={() => onEdit(bill)}
        >
          Edit
        </button>
      </div>
      {bill.people.length === 0 && (
        <p className="text-sm">Nobody is on this yet. Tap Edit to add them.</p>
      )}
      <ul className="-mx-2 flex flex-col">
        {bill.people.map((share) => (
          <li key={share.id}>
            <button
              type="button"
              className="flex min-h-14 w-full items-center gap-3 rounded-md px-2 text-left outline-none focus-visible:bg-accent active:bg-accent"
              onClick={() => onPay({ billId: bill.id, shareId: share.id })}
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate">{share.name}</span>
                <span className="type-caption">{paidLine(share)}</span>
              </span>
              {leftToPay(share) === 0 ? (
                <CheckIcon aria-hidden className="size-5 text-primary" />
              ) : (
                <span className="font-semibold">{exact(leftToPay(share))} left</span>
              )}
            </button>
          </li>
        ))}
      </ul>
      {left > 0 && bill.people.length > 1 && (
        <p className="text-sm font-medium">{exact(left)} still to come</p>
      )}
    </Card>
  )
}
