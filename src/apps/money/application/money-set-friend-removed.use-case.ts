import type { Result } from '@/lib/result'
import type { MoneyError } from '../domain/money.constants'
import type { FriendRepository } from './money-friend.repository'

/** Hides a friend from the lists, or brings them back. Their bills and payments stay as they are. */
export const setFriendRemoved =
  ({ friends }: { friends: FriendRepository }) =>
  async (id: string, isRemoved: boolean): Promise<Result<null, MoneyError>> => {
    const friend = (await friends.listFriends()).find((each) => each.id === id)
    if (!friend) return { ok: false, error: 'not-found' }
    await friends.saveFriend({ ...friend, isRemoved })
    return { ok: true, value: null }
  }
