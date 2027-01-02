import type { Friend, FriendBill, FriendGroup, FriendPayment } from '../domain/money-friend.entity'

/** What the screen showed when a payment was typed. If it is no longer so, nothing is saved. */
export type FriendBalanceSeen = {
  /** Plus is owed to you, minus is what you owe. */
  balanceCents: number
  /** Every entry that was open, when the payment settles them all; empty for a part payment. */
  settles: readonly string[]
}

/** Saved friends, their groups, and what was paid. Both of you see and change all of it. */
export type FriendRepository = {
  /** Removed friends too, as old bills still name them. */
  listFriends: () => Promise<Friend[]>
  /** Adds the friend, or replaces the one with the same id. */
  saveFriend: (friend: Friend) => Promise<void>
  listGroups: () => Promise<FriendGroup[]>
  saveGroup: (group: FriendGroup) => Promise<void>
  softDeleteGroup: (id: string) => Promise<void>
  listPayments: () => Promise<FriendPayment[]>
  /** All of it or nothing: the payment, and everything it settles. */
  recordPayment: (
    payment: FriendPayment,
    seen: FriendBalanceSeen,
  ) => Promise<'saved' | 'not-found' | 'changed-meanwhile'>
  /** Takes a payment back, and opens what it settled again. */
  undoPayment: (id: string) => Promise<'saved' | 'not-found'>
}

/** Bills with friends on them. */
export type FriendBillRepository = {
  list: () => Promise<FriendBill[]>
  findById: (id: string) => Promise<FriendBill | null>
  /** The friends' part of a receipt, if it has one. */
  findByScan: (scanId: string) => Promise<FriendBill | null>
  /**
   * Adds the bill with its shares, or replaces the one with the same id: all of it or nothing.
   * One that was deleted stays so.
   */
  save: (bill: FriendBill) => Promise<'saved' | 'not-found'>
  softDelete: (id: string) => Promise<void>
}
