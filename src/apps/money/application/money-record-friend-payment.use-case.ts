import type { Result } from '@/lib/result'
import type { FriendPayment } from '../domain/money-friend.entity'
import { isDayKey } from '../domain/money-month.entity'
import type { MoneyError } from '../domain/money.constants'
import type { FriendBalanceSeen, FriendRepository } from './money-friend.repository'
import type { Clock, MoneyPeople } from './money.ports'

export type FriendPaymentInput = FriendBalanceSeen & {
  /** Made by the form, so a payment sent twice counts once. */
  id: string
  friendId: string
  memberId: string
  /** Zero only settles entries that cancel out. */
  amountCents: number
  /** `YYYY-MM-DD`. */
  paidOn: string
}

type RecordFriendPaymentDeps = { people: MoneyPeople; friends: FriendRepository; now: Clock }

/**
 * Records money that went between a friend and one of you, towards whoever was owed. The whole
 * amount settles every entry that was on the screen; any other amount settles none and shows as
 * paid already. Refused when something changed since the screen was read, as the person would be
 * settling something else than they saw.
 */
export const recordFriendPayment =
  ({ people, friends, now }: RecordFriendPaymentDeps) =>
  async (input: FriendPaymentInput): Promise<Result<FriendPayment, MoneyError>> => {
    const { id, friendId, memberId, amountCents, paidOn, balanceCents, settles } = input
    const isWhole = amountCents === Math.abs(balanceCents)
    const isValid =
      Number.isSafeInteger(amountCents) &&
      Number.isSafeInteger(balanceCents) &&
      isDayKey(paidOn) &&
      [people.me.id, people.partner?.id].includes(memberId) &&
      (settles.length > 0 ? isWhole : amountCents > 0)
    if (!isValid) return { ok: false, error: 'invalid-input' }

    const payment: FriendPayment = {
      id,
      friendId,
      memberId,
      direction: balanceCents < 0 ? 'to-friend' : 'to-member',
      amountCents,
      paidOn,
      createdAt: now(),
    }
    const outcome = await friends.recordPayment(payment, { balanceCents, settles })
    return outcome === 'saved' ? { ok: true, value: payment } : { ok: false, error: outcome }
  }
