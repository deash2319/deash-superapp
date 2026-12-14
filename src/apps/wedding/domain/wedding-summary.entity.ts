import { sumCents } from './wedding-amount.entity'
import { isPaid, type Expense } from './wedding-expense.entity'
import { isNotInviting, isSeatable, type Guest, type Invite } from './wedding-invite.entity'
import type { Table } from './wedding-table.entity'

/** People (not invites) on the list, by what they are invited to and how they answered. */
export type GuestCounts = {
  invited: number
  church: number
  dinner: number
  yes: number
  no: number
  waiting: number
  notInviting: number
}

export const guestCounts = (invites: readonly Invite[], guests: readonly Guest[]): GuestCounts => {
  const people = (invite: Invite) => guests.filter((guest) => guest.inviteId === invite.id).length
  const count = (keep: (invite: Invite) => boolean) =>
    invites.filter(keep).reduce((total, invite) => total + people(invite), 0)
  const invitedTo = (invite: Invite) => !isNotInviting(invite)
  return {
    invited: count(invitedTo),
    church: count((invite) => invite.attendsChurch),
    dinner: count((invite) => invite.attendsDinner),
    yes: count((invite) => invitedTo(invite) && invite.rsvp === 'yes'),
    no: count((invite) => invitedTo(invite) && invite.rsvp === 'no'),
    waiting: count((invite) => invitedTo(invite) && invite.rsvp === 'waiting'),
    notInviting: count(isNotInviting),
  }
}

/** Dinner seating at a glance. */
export type SeatingCounts = { seated: number; toSeat: number; tables: number; seats: number }

export const seatingCounts = (
  invites: readonly Invite[],
  guests: readonly Guest[],
  tables: readonly Table[],
): SeatingCounts => {
  const seatable = new Set(invites.filter(isSeatable).map((invite) => invite.id))
  const diners = guests.filter((guest) => seatable.has(guest.inviteId))
  const seated = diners.filter((guest) => guest.tableId !== null).length
  return {
    seated,
    toSeat: diners.length - seated,
    tables: tables.length,
    seats: tables.reduce((total, table) => total + table.seats, 0),
  }
}

/** Dinner guests without a table, in invite order then their order on the invite. */
export const unseatedGuests = (invites: readonly Invite[], guests: readonly Guest[]) => {
  const order = new Map(invites.filter(isSeatable).map((invite, index) => [invite.id, index]))
  return guests
    .filter((guest) => guest.tableId === null && order.has(guest.inviteId))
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
