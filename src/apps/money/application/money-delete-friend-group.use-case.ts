import type { Result } from '@/lib/result'
import type { MoneyError } from '../domain/money.constants'
import type { FriendRepository } from './money-friend.repository'

/** Removes a group. The friends in it, and their bills, stay. */
export const deleteFriendGroup =
  ({ friends }: { friends: FriendRepository }) =>
  async (id: string): Promise<Result<null, MoneyError>> => {
    const isThere = (await friends.listGroups()).some((group) => group.id === id)
    if (!isThere) return { ok: false, error: 'not-found' }
    await friends.softDeleteGroup(id)
    return { ok: true, value: null }
  }
