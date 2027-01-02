import type { FriendBill } from '../domain/money-friend.entity'
import type { Scan } from '../domain/money-scan.entity'
import type { SharedExpense } from '../domain/money-shared-expense.entity'

/** The bills a receipt leaves. Null for a part where nothing is owed. */
export type ScanBills = { expense: SharedExpense | null; bill: FriendBill | null }

/** Receipts that friends are on. Both of you see and change them. */
export type ScanRepository = {
  findById: (id: string) => Promise<Scan | null>
  /**
   * Adds the receipt with its part in Us and its part with friends, or replaces the one with the
   * same id: all of it or nothing. A part that is null is taken away. One that was deleted stays so.
   */
  save: (scan: Scan, bills: ScanBills) => Promise<'saved' | 'not-found'>
  /** Removes the receipt with both its parts. */
  softDelete: (id: string) => Promise<void>
}
