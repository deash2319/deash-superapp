import type { Result } from '@/lib/result'
import type { MoneyError } from '../domain/money.constants'
import type { FriendBillRepository } from './money-friend.repository'

/** Removes a bill with friends, and everything owed for it. Payments stay. */
export const deleteFriendBill =
  ({ friendBills }: { friendBills: FriendBillRepository }) =>
  async (id: string): Promise<Result<null, MoneyError>> => {
    if (!(await friendBills.findById(id))) return { ok: false, error: 'not-found' }
    await friendBills.softDelete(id)
    return { ok: true, value: null }
  }
