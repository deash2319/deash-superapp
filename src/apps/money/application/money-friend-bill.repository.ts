import type { FriendBill } from '../domain/money-friend.entity'

/** Where money to collect from friends is kept. Both of you see and change it. */
export type FriendBillRepository = {
  list: () => Promise<FriendBill[]>
  findById: (id: string) => Promise<FriendBill | null>
  /** Adds the bill with its people, or replaces the one with the same id. */
  save: (bill: FriendBill) => Promise<void>
  /** Sets everything one friend has paid so far, touching nothing else on the bill. */
  setPaid: (billId: string, shareId: string, paidCents: number) => Promise<void>
  softDelete: (id: string) => Promise<void>
}
