import type { Result } from '@/lib/result'
import type { MoneyError } from '../domain/money.constants'
import type { FriendBillRepository } from './money-friend-bill.repository'

/** Removes money to collect, with everyone on it. */
export const deleteFriendBill =
  ({ friends }: { friends: FriendBillRepository }) =>
  async (id: string): Promise<Result<null, MoneyError>> => {
    if (!(await friends.findById(id))) return { ok: false, error: 'not-found' }
    await friends.softDelete(id)
    return { ok: true, value: null }
  }
