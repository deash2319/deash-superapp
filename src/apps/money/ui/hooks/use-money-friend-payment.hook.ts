import { toastWithUndo } from '@/lib/ui/undo-toast'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import type { FriendAccount } from '../../domain/money-friend.entity'
import { useMoneyStore } from './use-money-store.hook'

type Payment = { id: string; amountCents: number; paidOn: string }

/** Records and undoes what goes between a friend and one of you. */
export const useFriendPayment = ({ friend, memberId, netCents, open }: FriendAccount) => {
  const { run } = useMoneyStore()
  const { isBusy, once } = useOneAtATime()

  const undo = async (id: string) =>
    once(() => run((app) => app.undoFriendPayment(id), 'Payment undone'))

  /** The whole net settles everything that is open; anything else is a part of it. */
  const record = async ({ id, amountCents, paidOn }: Payment) => {
    const isWhole = amountCents === Math.abs(netCents)
    const result = await once(() =>
      run((app) =>
        app.recordFriendPayment({
          id,
          friendId: friend.id,
          memberId,
          amountCents,
          paidOn,
          balanceCents: netCents,
          settles: isWhole ? open.map(({ share }) => share.id) : [],
        }),
      ),
    )
    if (result?.ok) {
      toastWithUndo(isWhole ? `All settled with ${friend.name}` : 'Payment saved', () => undo(id))
    }
    return result?.ok ?? false
  }

  return { isBusy, record, undo }
}
