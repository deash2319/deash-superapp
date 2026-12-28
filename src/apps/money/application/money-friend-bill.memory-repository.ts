import type { FriendBill } from '../domain/money-friend.entity'
import type { FriendBillRepository } from './money-friend-bill.repository'
import { createMemoryRows } from './money-rows.memory-repository'

/** Money to collect from friends, in memory. */
export const createMemoryFriendBillRepository = (
  seed: readonly FriendBill[] = [],
): FriendBillRepository => {
  const rows = createMemoryRows(seed)
  return {
    list: async () => rows.visible(),
    findById: async (id) => rows.find(id),
    save: async (bill) => rows.put(bill),
    setPaid: async (billId, shareId, paidCents) => {
      const bill = rows.find(billId)
      if (!bill) return
      const people = bill.people.map((share) =>
        share.id === shareId ? { ...share, paidCents } : share,
      )
      rows.put({ ...bill, people })
    },
    softDelete: async (id) => rows.softDelete(id),
  }
}
