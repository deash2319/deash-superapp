import { sumCents } from './money-amount.entity'

/** One friend on a bill: what they owe and everything they have paid back so far. */
export type FriendShare = {
  id: string
  name: string
  owesCents: number
  /** All they have paid so far, not the last payment. It may pass what they owe. */
  paidCents: number
  position: number
}

/**
 * Something friends are paying one of you back for, such as a dinner. It is separate from what
 * the two of you owe each other: it never counts in the balance or in anyone's spending.
 */
export type FriendBill = {
  id: string
  /** The one of you who paid, and so gets the money. */
  owedTo: string
  /** `YYYY-MM-DD`. */
  spentOn: string
  description: string
  note: string | null
  people: readonly FriendShare[]
  createdBy: string
  createdAt: Date
}

type Paid = Pick<FriendShare, 'owesCents' | 'paidCents'>

/** What a friend still has to pay; never below zero when they paid too much. */
export const leftToPay = ({ owesCents, paidCents }: Paid) => Math.max(0, owesCents - paidCents)

/** What a friend paid beyond what they owed. */
export const overpaidBy = ({ owesCents, paidCents }: Paid) => Math.max(0, paidCents - owesCents)

/**
 * What a bill still has to bring in. One friend paying too much never makes up for another who
 * has not paid.
 */
export const leftOnBill = ({ people }: Pick<FriendBill, 'people'>) =>
  sumCents(people.map(leftToPay))

export const totalOfBill = ({ people }: Pick<FriendBill, 'people'>) =>
  sumCents(people.map(({ owesCents }) => owesCents))

/** Shares a total between `count` people in whole cents; the first ones take the odd cents. */
export const shareEvenly = (totalCents: number, count: number): number[] => {
  if (count <= 0) return []
  const each = Math.floor(totalCents / count)
  const odd = totalCents - each * count
  return Array.from({ length: count }, (_, index) => each + (index < odd ? 1 : 0))
}

export type FriendsOverview = {
  /** Bills with money still to come, newest first. */
  open: FriendBill[]
  /** Bills everyone has paid, newest first. */
  collected: FriendBill[]
  /** What friends still owe each of you, by person id. */
  owedCents: ReadonlyMap<string, number>
}

const newestFirst = (a: FriendBill, b: FriendBill) =>
  b.spentOn.localeCompare(a.spentOn) || b.createdAt.getTime() - a.createdAt.getTime()

/** Everything friends owe the two of you, whatever the month. */
export const friendsOverview = (bills: readonly FriendBill[]): FriendsOverview => {
  const sorted = [...bills].sort(newestFirst)
  const owedCents = new Map<string, number>()
  for (const bill of sorted) {
    owedCents.set(bill.owedTo, (owedCents.get(bill.owedTo) ?? 0) + leftOnBill(bill))
  }
  // A bill with nobody on it (its people did not save) is still open, so it can be fixed.
  const isCollected = (bill: FriendBill) => bill.people.length > 0 && leftOnBill(bill) === 0
  return {
    open: sorted.filter((bill) => !isCollected(bill)),
    collected: sorted.filter(isCollected),
    owedCents,
  }
}
