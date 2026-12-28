import { centsToInput, formatMoney, sumCents, toCents } from './money-amount.entity'
import { shareEvenly } from './money-friend.entity'

/** One person as typed in the form. */
export type FriendRow = {
  id: string
  name: string
  /** What they owe, as typed. Not read while the total is shared evenly. */
  owes: string
  /** What they have already paid, as typed; empty means nothing. */
  paid: string
  /** Set for someone already on the bill: what they have paid is changed on their own row. */
  paidBefore: number | null
}

export type FriendForm = {
  total: string
  /** True until someone's amount is typed by hand: the total is then shared between everyone. */
  isEven: boolean
  rows: readonly FriendRow[]
}

export type FriendRead = { id: string; name: string; owesCents: number; paidCents: number }

/** What each person owes as the form shows it: their even share, or what was typed. */
export const shownOwes = ({ total, isEven, rows }: FriendForm): string[] => {
  if (!isEven) return rows.map(({ owes }) => owes)
  const totalCents = toCents(total)
  if (totalCents === null || totalCents <= 0) return rows.map(() => '')
  return shareEvenly(totalCents, rows.length).map(centsToInput)
}

/** How the typed amounts compare with the total, or null while something is still missing. */
export const sumLine = (form: FriendForm): string | null => {
  const owes = shownOwes(form).map(toCents)
  if (owes.length === 0 || owes.some((cents) => cents === null)) return null
  const sum = sumCents(owes.map((cents) => cents ?? 0))
  const total = toCents(form.total)
  const exact = (cents: number) => formatMoney(cents, { exact: true })
  if (total === null || total === sum) return `Adds up to ${exact(sum)}.`
  return `Adds up to ${exact(sum)}, not ${exact(total)}.`
}

export type FriendFormReading = { ok: true; people: FriendRead[] } | { ok: false; message: string }

/** Checks the people typed in, and that what they owe adds up to the total. */
export const readFriends = (form: FriendForm): FriendFormReading => {
  const fail = (message: string) => ({ ok: false as const, message })
  if (form.rows.length === 0) return fail('Add at least one person.')
  // The total can be left out once every amount is typed by hand.
  const total = form.total.trim() === '' && !form.isEven ? null : toCents(form.total)
  if (total !== null && total <= 0) return fail('Enter an amount above $0.')
  if (total === null && (form.isEven || form.total.trim() !== '')) {
    return fail('Enter an amount above $0.')
  }
  if (form.rows.some(({ name }) => name.trim() === '')) {
    return fail('Give everyone a name, or remove the empty line.')
  }
  const owes = shownOwes(form)
  const people = form.rows.map(({ id, name, paid, paidBefore }, index) => ({
    id,
    name: name.trim(),
    owesCents: toCents(owes[index] ?? ''),
    paidCents: paidBefore ?? (paid.trim() === '' ? 0 : toCents(paid)),
  }))
  const read: FriendRead[] = []
  for (const { id, name, owesCents, paidCents } of people) {
    if (owesCents === null || owesCents <= 0) return fail(`Enter what ${name} owes, above $0.`)
    if (paidCents === null || paidCents < 0) {
      return fail(`Enter what ${name} has paid, or leave it empty.`)
    }
    read.push({ id, name, owesCents, paidCents })
  }
  const sum = sumCents(read.map(({ owesCents }) => owesCents))
  if (total !== null && sum !== total) {
    const exact = (cents: number) => formatMoney(cents, { exact: true })
    return fail(`These add up to ${exact(sum)}, not ${exact(total)}.`)
  }
  return { ok: true, people: read }
}
