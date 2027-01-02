import type { Result } from '@/lib/result'
import type { MoneyError } from '../domain/money.constants'
import type { FriendBillRepository } from './money-friend.repository'
import type { ScanRepository } from './money-scan.repository'

/**
 * Removes a bill with friends, and everything owed for it. Payments stay. When it came from a
 * receipt, all of that receipt goes, with its part in Us.
 */
export const deleteFriendBill =
  ({ friendBills, scans }: { friendBills: FriendBillRepository; scans: ScanRepository }) =>
  async (id: string): Promise<Result<null, MoneyError>> => {
    const bill = await friendBills.findById(id)
    if (!bill) return { ok: false, error: 'not-found' }
    await (bill.scanId ? scans.softDelete(bill.scanId) : friendBills.softDelete(id))
    return { ok: true, value: null }
  }
