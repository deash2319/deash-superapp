'use client'

import { PencilIcon } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import type { FriendBill } from '../../domain/money-friend.entity'
import { MoneyFriendAccount } from '../components/money-friend-account.component'
import {
  MoneyFriendBillSheet,
  type FriendBillSheetTarget,
} from '../components/money-friend-bill-sheet.component'
import { MoneyFriendSheet } from '../components/money-friend-sheet.component'
import { MoneyPageHeader } from '../components/money-page-header.component'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'
import { MONEY_PATHS } from '../money-paths.constants'

const BACK = { href: MONEY_PATHS.friends, label: 'Friends' }

/** One friend: what is open between them and you, and apart from that, them and your partner. */
export const MoneyFriendScreen = ({ friendId }: { friendId: string }) => {
  const { data } = useMoneyStore()
  const { partner } = useMoneyNames()
  const router = useRouter()
  const [bill, setBill] = useState<FriendBillSheetTarget>(null)
  const [isEditing, setIsEditing] = useState(false)
  /** Part of a receipt changes on the receipt, with everything else on it. */
  const openBill = (chosen: FriendBill) =>
    chosen.scanId ? router.push(MONEY_PATHS.savedScan(chosen.scanId)) : setBill(chosen)
  const isThis = ({ friend }: { friend: { id: string } }) => friend.id === friendId
  const mine = data.friends.accounts.find(isThis)
  const theirs = data.friends.partnerAccounts.find(isThis)

  if (!mine) {
    return (
      <div className="flex flex-col gap-4">
        <MoneyPageHeader title="Friend" back={BACK} />
        <p>They are not in your friends any more.</p>
      </div>
    )
  }

  const { friend } = mine
  const groups = data.friends.groups
    .filter(({ friendIds }) => friendIds.includes(friend.id))
    .map(({ name }) => name)
  const hasHistory = (account = mine) =>
    account.netCents !== 0 || account.open.length > 0 || account.payments.length > 0
  const isUnsettled = [mine, theirs].some(
    (account) => account && (account.netCents !== 0 || account.open.length > 0),
  )

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-2">
        <MoneyPageHeader title={friend.name} back={BACK} />
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Edit ${friend.name}`}
          onClick={() => setIsEditing(true)}
        >
          <PencilIcon aria-hidden />
        </Button>
      </div>
      {groups.length > 0 && <p className="-mt-5 type-caption">{groups.join(', ')}</p>}

      <MoneyFriendAccount account={mine} onOpenBill={openBill} />

      {partner && theirs && hasHistory(theirs) && (
        <section
          aria-labelledby="money-friend-partner"
          className="flex flex-col gap-3 border-t pt-6"
        >
          <h2 id="money-friend-partner" className="type-heading">
            {friend.name} and {partner.name}
          </h2>
          <MoneyFriendAccount account={theirs} onOpenBill={openBill} />
        </section>
      )}

      <MoneyFriendBillSheet target={bill} onClose={() => setBill(null)} />
      <MoneyFriendSheet
        friend={friend}
        isUnsettled={isUnsettled}
        isOpen={isEditing}
        onClose={() => setIsEditing(false)}
        onRemoved={() => router.push(MONEY_PATHS.friends)}
      />
    </div>
  )
}
