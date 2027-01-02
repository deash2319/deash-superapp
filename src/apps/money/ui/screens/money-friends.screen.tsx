'use client'

import { ChevronRightIcon, PlusIcon, UsersRoundIcon } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { formatMoney } from '../../domain/money-amount.entity'
import type { FriendAccount } from '../../domain/money-friend.entity'
import { MoneyFriendAvatar } from '../components/money-friend-avatar.component'
import {
  MoneyFriendBillSheet,
  type FriendBillSheetTarget,
} from '../components/money-friend-bill-sheet.component'
import { MoneySignedAmount } from '../components/money-signed-amount.component'
import { MoneyUsSwitch } from '../components/money-us-switch.component'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'
import { MONEY_PATHS } from '../money-paths.constants'

const exact = (cents: number) => formatMoney(cents, { exact: true })

/** What is open with a friend, in a few words. */
export const openLine = ({ friend, netCents, open }: FriendAccount) => {
  if (open.length === 0) return netCents === 0 ? 'Nothing open' : 'Adjustments'
  const [first] = open
  if (open.length > 1 || !first) return `${open.length} bills`
  return first.bill.payer.kind === 'friend' ? `1 bill, ${friend.name} paid` : '1 bill'
}

/** Friends: one figure for each, what comes to you and what you owe, whatever the month. */
export const MoneyFriendsScreen = () => {
  const { data, run } = useMoneyStore()
  const { partner } = useMoneyNames()
  const [bill, setBill] = useState<FriendBillSheetTarget>(null)
  const { accounts, friends, toComeCents, toPayCents, partnerNetCents } = data.friends
  const netCents = toComeCents - toPayCents
  const removed = friends.filter(({ isRemoved }) => isRemoved)

  return (
    <div className="flex flex-col gap-6">
      <MoneyUsSwitch />
      <header className="flex flex-col gap-1">
        <h1>
          <span className="block type-caption">
            {netCents < 0 ? 'You owe friends' : 'Friends owe you'}
          </span>
          <span className="block text-3xl font-semibold tracking-tight">
            {exact(Math.abs(netCents))}
          </span>
        </h1>
        <p className="type-caption">
          {exact(toComeCents)} to come, {exact(toPayCents)} to pay
        </p>
      </header>

      <section aria-labelledby="money-friends-people" className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 id="money-friends-people" className="type-heading">
            People
          </h2>
          <Button asChild variant="ghost" className="-mr-3 px-3 text-sm text-primary">
            <Link href={MONEY_PATHS.groups}>
              <UsersRoundIcon aria-hidden />
              Groups
            </Link>
          </Button>
        </div>
        {accounts.length === 0 && (
          <p className="type-caption">
            No friends yet. Add a bill with one, and they are saved here for the next.
          </p>
        )}
        <ul className="flex flex-col gap-3">
          {accounts.map((account) => (
            <li key={account.friend.id}>
              <Card
                as={Link}
                href={MONEY_PATHS.friend(account.friend.id)}
                className="flex min-h-16 items-center gap-3 px-4 py-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <MoneyFriendAvatar friend={account.friend} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-semibold">{account.friend.name}</span>
                  <span className="truncate type-caption">{openLine(account)}</span>
                </span>
                {(account.netCents !== 0 || account.open.length > 0) && (
                  <MoneySignedAmount cents={account.netCents} />
                )}
                <ChevronRightIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              </Card>
            </li>
          ))}
        </ul>
        {partner && partnerNetCents !== 0 && (
          <p className="type-caption">
            {partnerNetCents > 0 ? `Friends owe ${partner.name}` : `${partner.name} owes friends`}{' '}
            {exact(Math.abs(partnerNetCents))}
          </p>
        )}
      </section>

      <Button size="block" onClick={() => setBill('new')}>
        <PlusIcon aria-hidden />
        Add a friends’ bill
      </Button>

      {removed.length > 0 && (
        <details>
          <summary className="min-h-11 cursor-pointer content-center type-caption">
            Removed ({removed.length})
          </summary>
          <ul className="flex flex-col">
            {removed.map((friend) => (
              <li key={friend.id} className="flex min-h-12 items-center gap-3">
                <MoneyFriendAvatar friend={friend} />
                <span className="min-w-0 flex-1 truncate">{friend.name}</span>
                <Button
                  variant="ghost"
                  className="-mr-3 px-3 text-sm text-primary"
                  aria-label={`Bring back ${friend.name}`}
                  onClick={() =>
                    run((app) => app.setFriendRemoved(friend.id, false), `${friend.name} is back`)
                  }
                >
                  Bring back
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}

      <MoneyFriendBillSheet target={bill} onClose={() => setBill(null)} />
    </div>
  )
}
