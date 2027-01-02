import { sumCents } from './money-amount.entity'

/** Someone you share bills with, saved once and used on every bill. Both of you see them. */
export type Friend = {
  id: string
  name: string
  /** Which of the avatar colours they have, by number. */
  colour: number
  /** The name their bank shows on a PayNow transfer; never leaves the app. */
  paynowName: string | null
  /** Hidden from the lists; bills they are on keep them. */
  isRemoved: boolean
  createdAt: Date
}

/** A shortcut for picking friends. Changing one never changes a bill. */
export type FriendGroup = {
  id: string
  name: string
  /** An emoji. */
  icon: string
  friendIds: readonly string[]
  createdAt: Date
}

/** `to-member`: the friend owes, or paid, one of you. `to-friend`: the other way round. */
export type DebtDirection = 'to-member' | 'to-friend'

/** What one friend and one of you owe each other for a bill. */
export type FriendShare = {
  id: string
  friendId: string
  memberId: string
  direction: DebtDirection
  owesCents: number
  /** The payment that settled it, if any. Changing the bill later leaves it settled. */
  settledBy: string | null
  position: number
}

/** Who paid a bill: one of the two of you, or a friend. */
export type BillPayer = { kind: 'member' | 'friend'; id: string }

/**
 * A bill with friends on it. It is separate from what the two of you owe each other: it never
 * counts in that balance or in anyone's spending.
 */
export type FriendBill = {
  id: string
  payer: BillPayer
  /** `YYYY-MM-DD`. */
  spentOn: string
  description: string
  note: string | null
  /** The whole bill. Null on one from before friends were saved. */
  amountCents: number | null
  /** Who was in on it, friends and the two of you; null as above. */
  present: readonly string[] | null
  shares: readonly FriendShare[]
  /** The receipt this is the friends' part of; it only changes with that receipt. */
  scanId: string | null
  createdBy: string
  createdAt: Date
}

/** Money that went between a friend and one of you. It records that it moved; it moves none. */
export type FriendPayment = {
  id: string
  friendId: string
  memberId: string
  direction: DebtDirection
  amountCents: number
  /** `YYYY-MM-DD`. */
  paidOn: string
  createdAt: Date
}

/** From your side: plus is owed to you, minus is what you owe. */
export const signedCents = (direction: DebtDirection, cents: number) =>
  direction === 'to-member' ? cents : -cents

export type FriendEntry = { bill: FriendBill; share: FriendShare; cents: number }

/** Where a friend and one of you stand, and how it came to that. */
export type FriendAccount = {
  friend: Friend
  memberId: string
  /** Plus: they owe. Minus: they are owed. Every bill minus every payment, whatever the month. */
  netCents: number
  /** What no payment has settled yet, newest first. */
  open: FriendEntry[]
  /**
   * The rest of the net: part payments, and later changes to settled bills. With it, the open
   * entries always add up to the net.
   */
  adjustmentCents: number
  /** Newest first, each with the entries it settled. */
  payments: { payment: FriendPayment; settled: FriendEntry[] }[]
}

export type FriendsInput = {
  friends: readonly Friend[]
  groups: readonly FriendGroup[]
  bills: readonly FriendBill[]
  payments: readonly FriendPayment[]
}

type Dated = { createdAt: Date }
const newestFirst = (a: Dated & { day: string }, b: Dated & { day: string }) =>
  b.day.localeCompare(a.day) || b.createdAt.getTime() - a.createdAt.getTime()

const accountOf = (
  friend: Friend,
  memberId: string,
  { bills, payments }: FriendsInput,
): FriendAccount => {
  const isTheirs = (each: { friendId: string; memberId: string }) =>
    each.friendId === friend.id && each.memberId === memberId
  const entries = bills
    .flatMap((bill) =>
      bill.shares
        .filter(isTheirs)
        .map((share) => ({ bill, share, cents: signedCents(share.direction, share.owesCents) })),
    )
    .sort((a, b) =>
      newestFirst({ ...a.bill, day: a.bill.spentOn }, { ...b.bill, day: b.bill.spentOn }),
    )
  const paid = payments.filter(isTheirs)
  const open = entries.filter(({ share }) => share.settledBy === null)
  const netCents =
    sumCents(entries.map(({ cents }) => cents)) -
    sumCents(paid.map(({ direction, amountCents }) => signedCents(direction, amountCents)))
  return {
    friend,
    memberId,
    netCents,
    open,
    adjustmentCents: netCents - sumCents(open.map(({ cents }) => cents)),
    payments: [...paid]
      .sort((a, b) => newestFirst({ ...a, day: a.paidOn }, { ...b, day: b.paidOn }))
      .map((payment) => ({
        payment,
        settled: entries.filter(({ share }) => share.settledBy === payment.id),
      })),
  }
}

export type FriendsOverview = {
  /** Everyone ever saved, by name; the removed ones too, as old bills name them. */
  friends: Friend[]
  groups: FriendGroup[]
  bills: readonly FriendBill[]
  /** Each friend who is not removed: whoever you have something open with first, then by name. */
  accounts: FriendAccount[]
  /** What friends owe you, and what you owe friends. Both plus. */
  toComeCents: number
  toPayCents: number
  /** The same accounts from the other person's side. Never netted with yours. */
  partnerAccounts: FriendAccount[]
  partnerNetCents: number
}

const isOpen = ({ netCents, open }: FriendAccount) => netCents !== 0 || open.length > 0

/** Everything between friends and the two of you, whatever the month. */
export const friendsOverview = (
  input: FriendsInput,
  { meId, partnerId }: { meId: string; partnerId: string | null },
): FriendsOverview => {
  const byName = [...input.friends].sort((a, b) => a.name.localeCompare(b.name))
  const accountsWith = (memberId: string) =>
    byName
      .filter(({ isRemoved }) => !isRemoved)
      .map((friend) => accountOf(friend, memberId, input))
      .sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)))
  const accounts = accountsWith(meId)
  const partnerAccounts = partnerId === null ? [] : accountsWith(partnerId)
  const nets = accounts.map(({ netCents }) => netCents)
  const removed = new Set(byName.filter(({ isRemoved }) => isRemoved).map(({ id }) => id))
  return {
    friends: byName,
    groups: [...input.groups]
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((group) => ({ ...group, friendIds: group.friendIds.filter((id) => !removed.has(id)) })),
    bills: input.bills,
    accounts,
    toComeCents: sumCents(nets.filter((cents) => cents > 0)),
    toPayCents: sumCents(nets.filter((cents) => cents < 0).map(Math.abs)),
    partnerAccounts,
    partnerNetCents: sumCents(partnerAccounts.map(({ netCents }) => netCents)),
  }
}

/** Whether two versions of a bill say the same, whatever has been settled since. */
export const isSameFriendBill = (one: FriendBill, other: FriendBill) => {
  const typed = ({ payer, spentOn, description, note, amountCents, present, shares }: FriendBill) =>
    JSON.stringify([
      [payer.kind, payer.id, spentOn, description, note, amountCents, present],
      shares.map(({ friendId, memberId, owesCents }) => [friendId, memberId, owesCents]),
    ])
  return typed(one) === typed(other)
}

/** Whether a friend by this name is saved already; two can share one, after a warning. */
export const hasFriendNamed = (friends: readonly Friend[], name: string, exceptId?: string) =>
  friends.some(
    (friend) =>
      !friend.isRemoved &&
      friend.id !== exceptId &&
      friend.name.toLowerCase() === name.trim().toLowerCase(),
  )

/** How many avatar colours there are. */
export const FRIEND_COLOURS = 6

/** The colour fewest friends have, the first one of those. */
export const nextFriendColour = (friends: readonly Pick<Friend, 'colour'>[]) => {
  const uses = Array.from(
    { length: FRIEND_COLOURS },
    (_, colour) => friends.filter((friend) => friend.colour === colour).length,
  )
  return uses.indexOf(Math.min(...uses))
}
