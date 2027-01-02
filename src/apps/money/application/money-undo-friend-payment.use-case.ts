import type { Result } from '@/lib/result'
import type { MoneyError } from '../domain/money.constants'
import type { FriendRepository } from './money-friend.repository'

/** Takes back a payment that was recorded by mistake, and opens what it settled again. */
export const undoFriendPayment =
  ({ friends }: { friends: FriendRepository }) =>
  async (id: string): Promise<Result<null, MoneyError>> =>
    (await friends.undoPayment(id)) === 'saved'
      ? { ok: true, value: null }
      : { ok: false, error: 'not-found' }
