'use client'

import { PlusIcon, UsersIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { formatMoney } from '../../domain/money-amount.entity'
import type { FriendBill } from '../../domain/money-friend.entity'
import { MoneyFriendBillCard } from '../components/money-friend-bill-card.component'
import {
  MoneyFriendBillSheet,
  type FriendBillSheetTarget,
} from '../components/money-friend-bill-sheet.component'
import {
  MoneyFriendPaymentSheet,
  type FriendPaymentTarget,
} from '../components/money-friend-payment-sheet.component'
import { MoneyUsSwitch } from '../components/money-us-switch.component'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'

/** Friends: money either of you still has to collect, who owes it, and who has paid. */
export const MoneyFriendsScreen = () => {
  const { data } = useMoneyStore()
  const { me, partner } = useMoneyNames()
  const [bill, setBill] = useState<FriendBillSheetTarget>(null)
  const [payment, setPayment] = useState<FriendPaymentTarget>(null)
  const { open, collected, owedCents } = data.friends
  const owed = [
    { label: 'Friends owe you', cents: owedCents.get(me.id) ?? 0 },
    ...(partner
      ? [{ label: `Friends owe ${partner.name}`, cents: owedCents.get(partner.id) ?? 0 }]
      : []),
  ]
  const cards = (bills: readonly FriendBill[]) =>
    bills.map((each) => (
      <MoneyFriendBillCard key={each.id} bill={each} onEdit={setBill} onPay={setPayment} />
    ))

  return (
    <div className="flex flex-col gap-6">
      <MoneyUsSwitch />
      <header className="flex flex-col gap-3">
        {partner && (
          <p className="flex items-center gap-1.5 type-caption">
            <UsersIcon aria-hidden className="size-3.5" />
            You and {partner.name} see this
          </p>
        )}
        <h1 className="type-title">To collect from friends</h1>
        <dl className="grid grid-cols-2 gap-2">
          {owed.map(({ label, cents }) => (
            <div key={label} className="flex flex-col rounded-lg bg-card p-3">
              <dt className="type-caption">{label}</dt>
              <dd className="text-xl font-semibold">{formatMoney(cents)}</dd>
            </div>
          ))}
        </dl>
        <p className="type-caption">
          Every month counts here. It is kept apart from what the two of you owe each other.
        </p>
      </header>

      <section aria-labelledby="money-friends-open" className="flex flex-col gap-3">
        <h2 id="money-friends-open" className="type-heading">
          Still to collect
        </h2>
        {open.length === 0 ? (
          <p className="type-caption">
            Nothing to collect. Paid for friends? Add it, and tick them off as they pay you back.
          </p>
        ) : (
          cards(open)
        )}
      </section>

      <Button size="block" onClick={() => setBill('new')}>
        <PlusIcon aria-hidden />
        Add money to collect
      </Button>

      {collected.length > 0 && (
        <details>
          <summary className="min-h-11 cursor-pointer content-center type-heading">
            All paid ({collected.length})
          </summary>
          <div className="flex flex-col gap-3 pt-2">{cards(collected)}</div>
        </details>
      )}

      <MoneyFriendBillSheet target={bill} onClose={() => setBill(null)} />
      <MoneyFriendPaymentSheet target={payment} onClose={() => setPayment(null)} />
    </div>
  )
}
