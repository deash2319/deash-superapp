import type { Result } from '@/lib/result'
import type { FriendShare } from '../domain/money-friend.entity'
import type { MoneyError } from '../domain/money.constants'
import type { FriendBillRepository } from './money-friend-bill.repository'

export type FriendPaymentInput = {
  billId: string
  shareId: string
  /** Everything they have paid so far, so sending it twice changes nothing. Zero undoes it. */
  paidCents: number
  /** What the screen showed as paid. If it is no longer that, nothing is saved. */
  wasPaidCents: number
}

/**
 * Records how much a friend has paid back so far: nothing, part, all, or a bit too much. Refused
 * when the other of you recorded a payment meanwhile, so theirs is never written over unseen.
 */
export const recordFriendPayment =
  ({ friends }: { friends: FriendBillRepository }) =>
  async (input: FriendPaymentInput): Promise<Result<FriendShare, MoneyError>> => {
    const { billId, shareId, paidCents, wasPaidCents } = input
    if (!Number.isSafeInteger(paidCents) || paidCents < 0) {
      return { ok: false, error: 'invalid-input' }
    }
    const bill = await friends.findById(billId)
    const share = bill?.people.find(({ id }) => id === shareId)
    if (!share) return { ok: false, error: 'not-found' }
    if (share.paidCents === paidCents) return { ok: true, value: share }
    if (share.paidCents !== wasPaidCents) return { ok: false, error: 'changed-meanwhile' }
    await friends.setPaid(billId, shareId, paidCents)
    return { ok: true, value: { ...share, paidCents } }
  }
