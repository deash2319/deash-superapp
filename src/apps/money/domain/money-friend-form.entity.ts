import { centsToInput, sumCents, toCents } from './money-amount.entity'
import type { BillPayer, FriendBill } from './money-friend.entity'
import {
  splitWithFriends,
  typedFor,
  type FriendSplit,
  type FriendSplitReading,
} from './money-friend-split.entity'

/** A bill with friends while it is being typed. */
export type FriendBillForm = {
  total: string
  present: readonly string[]
  payer: BillPayer
  /** What each person owes, as typed. Null shares it evenly. */
  exact: Readonly<Record<string, string>> | null
}

export const emptyFriendForm = (meId: string): FriendBillForm => ({
  total: '',
  present: [meId],
  payer: { kind: 'member', id: meId },
  exact: null,
})

/** Puts someone in on the bill, or takes them out. */
export const withPerson = (form: FriendBillForm, id: string): FriendBillForm => ({
  ...form,
  present: form.present.includes(id)
    ? form.present.filter((each) => each !== id)
    : [...form.present, id],
})

/** Puts everyone of a group in; whoever was in stays in. */
export const withEveryone = (form: FriendBillForm, ids: readonly string[]): FriendBillForm => ({
  ...form,
  present: [...new Set([...form.present, ...ids])],
})

/** The form a saved bill opens with. */
export const friendFormOf = (bill: FriendBill, members: readonly string[]): FriendBillForm => {
  const { payer, shares } = bill
  const owes = (id: string) =>
    shares.find((share) => (payer.kind === 'friend' ? share.memberId : share.friendId) === id)
  const typed = (ids: readonly string[]) =>
    Object.fromEntries(
      ids.map((id) => {
        // What the two of you owe each other for it is not kept with the friends' bill.
        if (payer.kind === 'member' && members.includes(id)) return [id, '']
        return [id, centsToInput(owes(id)?.owesCents ?? 0)]
      }),
    )
  if (bill.amountCents === null || bill.present === null) {
    // The same name could be typed twice on those; they are one friend now.
    const friends = [...new Set(shares.map(({ friendId }) => friendId))]
    const sumOf = (list: typeof shares) => sumCents(list.map(({ owesCents }) => owesCents))
    const exact = friends.map((id) => [
      id,
      centsToInput(sumOf(shares.filter(({ friendId }) => friendId === id))),
    ])
    return {
      total: centsToInput(sumOf(shares)),
      present: friends,
      payer,
      exact: Object.fromEntries(exact),
    }
  }
  const { amountCents, present } = bill
  const even = splitWithFriends({ amountCents, present, payer, exact: null }, members)
  const isEven =
    even.ok &&
    even.debts.length === shares.length &&
    even.debts.every(
      ({ friendId, memberId, owesCents }) =>
        owes(payer.kind === 'friend' ? memberId : friendId)?.owesCents === owesCents,
    )
  return {
    total: centsToInput(amountCents),
    present,
    payer,
    exact: isEven ? null : typed(typedFor({ present, payer }, members)),
  }
}

/** What the form says so far: everything to save, or the one thing that is wrong. */
export const readFriendForm = (
  form: FriendBillForm,
  members: readonly string[],
):
  | (Extract<FriendSplitReading, { ok: true }> & { split: FriendSplit })
  | { ok: false; message: string } => {
  const amountCents = toCents(form.total)
  if (amountCents === null || amountCents <= 0) return { ok: false, message: 'Enter the amount.' }
  const { present, payer } = form
  const exact: Record<string, number> = {}
  if (form.exact) {
    for (const id of typedFor(form, members)) {
      const cents = toCents(form.exact[id] ?? '')
      if (cents !== null) exact[id] = cents
    }
  }
  const split = { amountCents, present, payer, exact: form.exact && exact }
  const reading = splitWithFriends(split, members)
  return reading.ok ? { ...reading, split } : reading
}

/** Turns to typed amounts, starting from the even shares. */
export const toExact = (form: FriendBillForm, members: readonly string[]): FriendBillForm => {
  const even = readFriendForm({ ...form, exact: null }, members)
  const centsOf = (id: string) => {
    if (!even.ok) return null
    if (even.betweenYou?.memberId === id) return even.betweenYou.owesCents
    const key = form.payer.kind === 'friend' ? 'memberId' : 'friendId'
    return even.debts.find((debt) => debt[key] === id)?.owesCents ?? 0
  }
  return {
    ...form,
    exact: Object.fromEntries(
      typedFor(form, members).map((id) => {
        const cents = centsOf(id)
        return [id, cents === null ? '' : centsToInput(cents)]
      }),
    ),
  }
}
