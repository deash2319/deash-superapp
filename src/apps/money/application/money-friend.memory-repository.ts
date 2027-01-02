import {
  signedCents,
  type FriendBill,
  type FriendsInput,
  type FriendShare,
} from '../domain/money-friend.entity'
import { sumCents } from '../domain/money-amount.entity'
import type { FriendBillRepository, FriendRepository } from './money-friend.repository'
import { createMemoryRows } from './money-rows.memory-repository'

/**
 * Friends and their bills in memory. Both in one, as a payment settles shares on bills; the
 * database does the same in `money.record_friend_payment`.
 */
export const createMemoryFriendRepositories = (
  seed: FriendsInput = { friends: [], groups: [], bills: [], payments: [] },
): { friends: FriendRepository; friendBills: FriendBillRepository } => {
  // Removed friends stay in the list with a flag, so they are not soft-deleted here.
  const friends = createMemoryRows(seed.friends)
  const groups = createMemoryRows(seed.groups)
  const bills = createMemoryRows(seed.bills)
  const payments = createMemoryRows(seed.payments)

  const changeShares = (
    isWanted: (share: FriendShare) => boolean,
    change: Partial<FriendShare>,
    list: readonly FriendBill[],
  ) =>
    list
      .filter(({ shares }) => shares.some(isWanted))
      .forEach((bill) =>
        bills.put({
          ...bill,
          shares: bill.shares.map((share) => (isWanted(share) ? { ...share, ...change } : share)),
        }),
      )

  return {
    friends: {
      listFriends: async () => friends.visible(),
      saveFriend: async (friend) => friends.put(friend),
      listGroups: async () => groups.visible(),
      saveGroup: async (group) => groups.put(group),
      softDeleteGroup: async (id) => groups.softDelete(id),
      listPayments: async () => payments.visible(),

      recordPayment: async (payment, { balanceCents, settles }) => {
        if (payments.everything().some(({ id }) => id === payment.id)) {
          // Sent again after the answer got lost; with anything else in it, it is not what was saved.
          const before = payments.find(payment.id)
          const isSame =
            before?.friendId === payment.friendId &&
            before.memberId === payment.memberId &&
            before.direction === payment.direction &&
            before.amountCents === payment.amountCents
          return isSame ? 'saved' : 'changed-meanwhile'
        }
        if (!friends.find(payment.friendId)) return 'not-found'
        const isTheirs = (each: { friendId: string; memberId: string }) =>
          each.friendId === payment.friendId && each.memberId === payment.memberId
        const shares = bills.visible().flatMap((bill) => bill.shares.filter(isTheirs))
        const owed = shares.map((share) => signedCents(share.direction, share.owesCents))
        const paid = payments
          .visible()
          .filter(isTheirs)
          .map((each) => signedCents(each.direction, each.amountCents))
        if (sumCents(owed) - sumCents(paid) !== balanceCents) return 'changed-meanwhile'
        const open = shares.filter(({ settledBy }) => settledBy === null).map(({ id }) => id)
        if (settles.length > 0 && [...open].sort().join() !== [...settles].sort().join()) {
          return 'changed-meanwhile'
        }
        payments.put(payment)
        changeShares(({ id }) => settles.includes(id), { settledBy: payment.id }, bills.visible())
        return 'saved'
      },

      undoPayment: async (id) => {
        if (!payments.find(id)) return 'not-found'
        payments.softDelete(id)
        changeShares(({ settledBy }) => settledBy === id, { settledBy: null }, bills.visible())
        return 'saved'
      },
    },

    friendBills: {
      list: async () => bills.visible(),
      findById: async (id) => bills.find(id),
      findByScan: async (scanId) => bills.visible().find((bill) => bill.scanId === scanId) ?? null,
      save: async (bill) => {
        const isDeleted =
          bills.find(bill.id) === null && bills.everything().some(({ id }) => id === bill.id)
        if (isDeleted) return 'not-found'
        bills.put(bill)
        return 'saved'
      },
      softDelete: async (id) => bills.softDelete(id),
    },
  }
}
