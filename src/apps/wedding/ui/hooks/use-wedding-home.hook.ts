'use client'

import { formatMoney } from '../../domain/wedding-amount.entity'
import type { DateKey } from '../../domain/wedding-day.entity'
import { dinnerCounts, paxStatus, waitlistOf } from '../../domain/wedding-dinner.entity'
import { dueSoon, isPaid, paymentStatus } from '../../domain/wedding-expense.entity'
import { budgetSummary, guestCounts, seatingCounts } from '../../domain/wedding-summary.entity'
import { splitTodos } from '../../domain/wedding-todo.entity'
import type { WeddingOverview } from '../../server/wedding.container'
import { useWeddingStore } from './use-wedding-store.hook'

const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`

const guestsLine = ({ invites, guests, settings }: WeddingOverview) => {
  if (invites.length === 0) return 'No guests yet'
  const { church, dinner } = guestCounts(invites, guests)
  const answers = `Church ${church.yes} yes of ${church.invited} · Dinner ${dinner.yes} yes of ${dinner.invited}`
  const listed = new Set(invites.map((invite) => invite.id))
  const people = guests.filter((guest) => listed.has(guest.inviteId))
  const seatsFree = paxStatus(dinnerCounts(people).headcount, settings.dinnerPaxLimit).left ?? 0
  const waiting = waitlistOf(people).length
  // When seats are free and people are waiting for one (ADR-0020).
  return seatsFree > 0 && waiting > 0
    ? `${answers} · ${plural(seatsFree, 'seat')} free, ${waiting} on the waitlist`
    : answers
}

const seatingLine = ({ invites, guests, tables }: WeddingOverview) => {
  if (tables.length === 0) return 'No tables yet'
  const counts = seatingCounts(invites, guests, tables)
  return `${plural(counts.tables, 'table')} · ${counts.seated} of ${counts.seated + counts.toSeat} seated`
}

/** The unpaid payment with the earliest due date, as "next payment in 9 days". */
const nextPaymentText = (data: WeddingOverview, today: DateKey) => {
  const next = data.expenses
    .filter((expense) => !isPaid(expense) && expense.dueOn)
    .sort((a, b) => (a.dueOn ?? '').localeCompare(b.dueOn ?? ''))[0]
  if (!next) return null
  const status = paymentStatus(next, today)
  if (status.kind === 'overdue') return `a payment is ${plural(status.days, 'day')} late`
  if (status.kind !== 'due') return null
  if (status.days === 0) return 'next payment today'
  if (status.days === 1) return 'next payment tomorrow'
  return `next payment in ${status.days} days`
}

const expensesLine = (data: WeddingOverview, today: DateKey) => {
  if (data.expenses.length === 0) return 'Nothing spent yet'
  const spent = `${formatMoney(budgetSummary(data.expenses, null).paidCents)} spent`
  const next = nextPaymentText(data, today)
  return next ? `${spent} · ${next}` : spent
}

const vendorsLine = ({ vendors, expenses }: WeddingOverview, today: DateKey) => {
  if (vendors.length === 0) return 'No vendors yet'
  const soon = dueSoon(expenses, today).filter((expense) => expense.vendorId !== null).length
  const count = plural(vendors.length, 'vendor')
  return soon === 0 ? count : `${count} · ${plural(soon, 'payment')} due soon`
}

const todoLine = ({ todos }: WeddingOverview) => {
  if (todos.length === 0) return 'Nothing on the list yet'
  const [next] = splitTodos(todos).open
  return next ? `Next: ${next.title}` : 'All done'
}

/**
 * What Home shows (ADR-0021): a line for each part of the planner saying where it stands. The
 * phone and desktop views only draw it, with the countdown.
 */
export const useWeddingHome = () => {
  const { data, today } = useWeddingStore()
  const sections = [
    { href: '/wedding/guests', label: 'Guests', line: guestsLine(data) },
    { href: '/wedding/seating', label: 'Seating', line: seatingLine(data) },
    { href: '/wedding/expenses', label: 'Expenses', line: expensesLine(data, today) },
    { href: '/wedding/vendors', label: 'Vendors', line: vendorsLine(data, today) },
    { href: '/wedding/todo', label: 'To-do', line: todoLine(data) },
  ]
  return { data, today, sections }
}

export type WeddingHome = ReturnType<typeof useWeddingHome>
