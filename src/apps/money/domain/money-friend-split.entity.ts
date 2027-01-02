import { formatMoney, sumCents } from './money-amount.entity'
import type { BillPayer, DebtDirection } from './money-friend.entity'

/** A bill with friends as it is typed: who was in on it, who paid, and how it is shared. */
export type FriendSplit = {
  amountCents: number
  /** Ids of friends and of the two of you. */
  present: readonly string[]
  payer: BillPayer
  /** What each person owes, typed by hand. Null shares it evenly. */
  exact: Readonly<Record<string, number>> | null
}

export type FriendDebt = {
  friendId: string
  memberId: string
  direction: DebtDirection
  owesCents: number
}

export type FriendSplitReading =
  | {
      ok: true
      /** What a friend and one of you owe each other. */
      debts: FriendDebt[]
      /**
       * What the other of you owes the one who paid: that belongs in Us, not with friends. The
       * amount is null when it was not typed, as nothing here depends on it.
       */
      betweenYou: { memberId: string; owesCents: number | null } | null
    }
  | { ok: false; message: string }

/**
 * Whose shares are kept. When one of you paid, everyone else's; when a friend paid, only the two
 * of you's, as what other friends owe that friend is between them.
 */
export const typedFor = (
  { present, payer }: Pick<FriendSplit, 'present' | 'payer'>,
  members: readonly string[],
) =>
  payer.kind === 'friend'
    ? members.filter((id) => present.includes(id))
    : present.filter((id) => id !== payer.id)

const exactly = (cents: number) => formatMoney(cents, { exact: true })

/** Even shares in whole cents. The odd cents are whoever paid's, or the first ones' if they were not in. */
const evenShares = ({ amountCents, present, payer }: FriendSplit) => {
  const each = Math.floor(amountCents / present.length)
  const odd = amountCents - each * present.length
  const isPayerIn = present.includes(payer.id)
  return (id: string) => {
    if (!isPayerIn) return each + (present.indexOf(id) < odd ? 1 : 0)
    return each + (id === payer.id ? odd : 0)
  }
}

/** What everyone owes for a bill, or what is wrong with it. */
export const splitWithFriends = (
  split: FriendSplit,
  members: readonly string[],
): FriendSplitReading => {
  const { amountCents, present, payer, exact } = split
  const fail = (message: string) => ({ ok: false as const, message })
  if (present.length === 0) return fail('Pick who was in on it.')
  const owing = typedFor(split, members)
  if (payer.kind === 'friend' && owing.length === 0) return fail('Pick which of you was in on it.')
  if (payer.kind === 'member' && owing.every((id) => members.includes(id))) {
    return fail('Pick a friend who was in on it.')
  }

  const even = evenShares(split)
  const shares = owing.map((id) => ({ id, cents: exact ? exact[id] : even(id) }))
  const isNeeded = (id: string) => payer.kind === 'friend' || !members.includes(id)
  if (shares.some(({ id, cents = isNeeded(id) ? -1 : 0 }) => cents < 0)) {
    return fail('Enter what everyone owes, or 0.')
  }
  const typed = sumCents(shares.map(({ cents }) => cents ?? 0))
  if (typed > amountCents) {
    return fail(`These add up to ${exactly(typed)}, more than ${exactly(amountCents)}.`)
  }
  const isRestSomeones =
    present.some((id) => !owing.includes(id)) || shares.some(({ cents }) => cents === undefined)
  if (typed < amountCents && !isRestSomeones) {
    return fail(`These add up to ${exactly(typed)}, not ${exactly(amountCents)}.`)
  }

  const debts: FriendDebt[] = []
  let betweenYou: { memberId: string; owesCents: number | null } | null = null
  for (const { id, cents = null } of shares) {
    if (cents === 0) continue
    if (cents === null) betweenYou = { memberId: id, owesCents: null }
    else if (payer.kind === 'friend') {
      debts.push({ friendId: payer.id, memberId: id, direction: 'to-friend', owesCents: cents })
    } else if (members.includes(id)) betweenYou = { memberId: id, owesCents: cents }
    else debts.push({ friendId: id, memberId: payer.id, direction: 'to-member', owesCents: cents })
  }
  if (debts.length === 0) return fail('Nobody owes anything for this, so there is nothing to keep.')
  return { ok: true, debts, betweenYou }
}
