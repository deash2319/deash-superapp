import { sumCents } from './money-amount.entity'
import type { BillPayer } from './money-friend.entity'
import type { FriendDebt } from './money-friend-split.entity'
import type { SplitItem } from './money-shared-expense.entity'

/** One line of a receipt; a negative amount is a discount. */
export type ScanItem = {
  id: string
  name: string
  amountCents: number
  /** Ids of everyone who had it, friends and the two of you. */
  had: readonly string[]
  position: number
}

/** What a receipt's sums depend on. */
export type ScanBill = {
  payer: BillPayer
  servicePercent: number
  gstPercent: number
  /** Who was there, friends and the two of you. */
  present: readonly string[]
  items: readonly ScanItem[]
}

/**
 * A receipt that friends are on. Its part in Us and its part with friends are worked out from it,
 * so both follow when an item changes.
 */
export type Scan = ScanBill & {
  id: string
  /** `YYYY-MM-DD`. */
  spentOn: string
  description: string
  createdBy: string
  createdAt: Date
}

const greatestDivisor = (a: number, b: number): number => (b === 0 ? a : greatestDivisor(b, a % b))

/**
 * What everyone who was there had, in whole cents. Service is added first and GST on top, both in
 * proportion, and it is rounded once at the end. Odd cents go to whoever paid; when they had
 * nothing themselves, to whoever was nearest to the next cent.
 */
export const scanShares = ({ payer, servicePercent, gstPercent, present, items }: ScanBill) => {
  const factor = (1 + servicePercent / 100) * (1 + gstPercent / 100)
  const totalCents = Math.max(
    0,
    Math.round(sumCents(items.map(({ amountCents }) => amountCents)) * factor),
  )
  // In parts of a cent that every item divides into, so sharing one is exact.
  const parts = items.reduce(
    (all, { had }) => (all * had.length) / greatestDivisor(all, had.length),
    1,
  )
  const exactFor = (id: string) =>
    (sumCents(
      items
        .filter(({ had }) => had.includes(id))
        .map(({ amountCents, had }) => (amountCents * parts) / had.length),
    ) /
      parts) *
    factor

  const isPayerEating = items.some(({ had }) => had.includes(payer.id))
  const others = present
    .filter((id) => id !== payer.id)
    .map((id) => {
      const exact = exactFor(id)
      const cents = Math.max(0, isPayerEating ? Math.round(exact) : Math.floor(exact))
      return { id, exact, cents }
    })
  const left = () => totalCents - sumCents(others.map(({ cents }) => cents))
  // Whose cents are furthest from what they had goes first.
  const giveOrTake = (step: 1 | -1) => {
    const [next] = others
      .filter(({ cents }) => step === 1 || cents > 0)
      .sort((a, b) => step * (b.exact - b.cents - (a.exact - a.cents)))
    if (next) next.cents += step
    return next !== undefined
  }
  while (left() < 0 && giveOrTake(-1));
  while (!isPayerEating && left() > 0 && giveOrTake(1));

  const centsOf = new Map(others.map(({ id, cents }) => [id, cents]))
  const shares = new Map(present.map((id) => [id, centsOf.get(id) ?? left()]))
  return { totalCents, shares }
}

export type ScanParts = {
  /** The two of you's shares, never the whole receipt. Null when nothing is owed between you. */
  us: { paidBy: string; amountCents: number; otherOwesCents: number } | null
  /** What friends and you owe each other. */
  debts: FriendDebt[]
}

/** Where each part of a receipt belongs: between the two of you, and with friends. */
export const scanParts = (bill: ScanBill, members: readonly string[]): ScanParts => {
  const { payer } = bill
  const { shares } = scanShares(bill)
  const owing = [...shares].filter(([id, cents]) => id !== payer.id && cents > 0)
  if (payer.kind === 'friend') {
    return {
      us: null,
      debts: owing
        .filter(([id]) => members.includes(id))
        .map(([memberId, owesCents]) => ({
          friendId: payer.id,
          memberId,
          direction: 'to-friend',
          owesCents,
        })),
    }
  }
  const otherOwesCents = sumCents(
    owing.filter(([id]) => members.includes(id)).map(([, cents]) => cents),
  )
  return {
    us:
      otherOwesCents === 0
        ? null
        : {
            paidBy: payer.id,
            amountCents: (shares.get(payer.id) ?? 0) + otherOwesCents,
            otherOwesCents,
          },
    debts: owing
      .filter(([id]) => !members.includes(id))
      .map(([friendId, owesCents]) => ({
        friendId,
        memberId: payer.id,
        direction: 'to-member',
        owesCents,
      })),
  }
}

/** No friend paid or was there, so it is an ordinary bill in Us with its items. */
export const isOnlyTheTwoOfYou = ({ payer, present }: ScanBill, members: readonly string[]) =>
  [payer.id, ...present].every((id) => members.includes(id))

/** The items as Us keeps them: for both, for whoever paid, or for the other of you. */
export const itemsForTwo = ({ payer, items }: ScanBill): SplitItem[] =>
  items.map(({ had, ...item }) => ({
    ...item,
    forWhom: had.length > 1 ? 'both' : had[0] === payer.id ? 'payer' : 'other',
  }))

/** Whether two versions of a receipt say the same. */
export const isSameScan = (one: Scan, other: Scan) => {
  const typed = (scan: Scan) =>
    JSON.stringify([
      [scan.payer.kind, scan.payer.id, scan.spentOn, scan.description],
      [scan.servicePercent, scan.gstPercent, scan.present],
      scan.items.map(({ name, amountCents, had }) => [name, amountCents, had]),
    ])
  return typed(one) === typed(other)
}
