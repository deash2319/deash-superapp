import { sumCents } from './wedding-amount.entity'
import { isPaid, type Expense } from './wedding-expense.entity'
import { isNotInviting, isSeatable, type Guest, type Invite } from './wedding-invite.entity'
import type { Table } from './wedding-table.entity'

/** People (not groups) on the list, by what they are invited to and how they answered. */
export type GuestCounts = {
  invited: number
  church: number
  dinner: number
  yes: number
  no: number
  maybe: number
  waiting: number
  notInviting: number
}

/** The people in groups still on the list. */
const listed = (invites: readonly Invite[], guests: readonly Guest[]) => {
  const ids = new Set(invites.map((invite) => invite.id))
  return guests.filter((guest) => ids.has(guest.inviteId))
}

export const guestCounts = (invites: readonly Invite[], guests: readonly Guest[]): GuestCounts => {
  const people = listed(invites, guests)
  const invited = people.filter((guest) => !isNotInviting(guest))
  const answered = (rsvp: Guest['rsvp']) => invited.filter((guest) => guest.rsvp === rsvp).length
  return {
    invited: invited.length,
    church: people.filter((guest) => guest.attendsChurch).length,
    dinner: people.filter((guest) => guest.attendsDinner).length,
    yes: answered('yes'),
    no: answered('no'),
    maybe: answered('maybe'),
    waiting: answered('waiting'),
    notInviting: people.length - invited.length,
  }
}

/** Dinner seating at a glance. */
export type SeatingCounts = { seated: number; toSeat: number; tables: number; seats: number }

export const seatingCounts = (
  invites: readonly Invite[],
  guests: readonly Guest[],
  tables: readonly Table[],
): SeatingCounts => {
  const diners = listed(invites, guests).filter(isSeatable)
  const seated = diners.filter((guest) => guest.tableId !== null).length
  return {
    seated,
    toSeat: diners.length - seated,
    tables: tables.length,
    seats: tables.reduce((total, table) => total + table.seats, 0),
  }
}

/** Dinner guests without a table, in group order then their order in the group. */
export const unseatedGuests = (invites: readonly Invite[], guests: readonly Guest[]) => {
  const order = new Map(invites.map((invite, index) => [invite.id, index]))
  return guests
    .filter((guest) => guest.tableId === null && order.has(guest.inviteId) && isSeatable(guest))
    .sort(
      (a, b) =>
        (order.get(a.inviteId) ?? 0) - (order.get(b.inviteId) ?? 0) || a.position - b.position,
    )
}

/** Money against the budget: the bar counts what is paid plus what is still to pay. */
export type BudgetSummary = {
  budgetCents: number | null
  paidCents: number
  toPayCents: number
  /** Budget left after everything paid and to pay; negative when over; null with no budget. */
  leftCents: number | null
}

export const budgetSummary = (
  expenses: readonly Expense[],
  budgetCents: number | null,
): BudgetSummary => {
  const paidCents = sumCents(expenses.filter(isPaid).map((expense) => expense.amountCents))
  const toPayCents = sumCents(
    expenses.filter((expense) => !isPaid(expense)).map((expense) => expense.amountCents),
  )
  return {
    budgetCents,
    paidCents,
    toPayCents,
    leftCents: budgetCents === null ? null : budgetCents - paidCents - toPayCents,
  }
}
