'use client'

import { SettingsIcon } from 'lucide-react'
import Link from 'next/link'
import { formatMoney } from '../../domain/wedding-amount.entity'
import { formatLongDate, type DateKey } from '../../domain/wedding-day.entity'
import { dinnerCounts, paxStatus, waitlistOf } from '../../domain/wedding-dinner.entity'
import { dueSoon, isPaid, paymentStatus } from '../../domain/wedding-expense.entity'
import { countdownLabel, daysToGo } from '../../domain/wedding-settings.entity'
import { budgetSummary, guestCounts, seatingCounts } from '../../domain/wedding-summary.entity'
import { splitTodos } from '../../domain/wedding-todo.entity'
import type { WeddingOverview } from '../../server/wedding.container'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'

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

/** The big number in the header, or words when the day is close, past or not set. */
const Countdown = ({ data, today }: { data: WeddingOverview; today: DateKey }) => {
  const days = daysToGo(data.settings, today)
  const { weddingDate } = data.settings
  if (days === null || !weddingDate) {
    return (
      <Link
        href="/wedding/settings"
        className="wedding-display mt-4 inline-block text-[28px] font-medium underline underline-offset-4"
      >
        Set the date
      </Link>
    )
  }
  return (
    <>
      {days >= 1 ? (
        <>
          <p className="wedding-display mt-3.5 mb-0.5 text-[112px] leading-none font-medium">
            {days}
          </p>
          <p className="wedding-display text-[22px] font-medium">
            {days === 1 ? 'day to go' : 'days to go'}
          </p>
        </>
      ) : (
        <p className="wedding-display mt-4 text-[44px] leading-tight font-medium">
          {countdownLabel(days)}
        </p>
      )}
      <p className="mt-2 text-sm text-(--wedding-on-hero-muted)">{formatLongDate(weddingDate)}</p>
    </>
  )
}

/** The countdown, and a line for each part of the planner saying where it stands. */
export const WeddingHomeScreen = () => {
  const { data, today } = useWeddingStore()
  const sections = [
    { href: '/wedding/guests', label: 'Guests', line: guestsLine(data) },
    { href: '/wedding/seating', label: 'Seating', line: seatingLine(data) },
    { href: '/wedding/expenses', label: 'Expenses', line: expensesLine(data, today) },
    { href: '/wedding/vendors', label: 'Vendors', line: vendorsLine(data, today) },
    { href: '/wedding/todo', label: 'To-do', line: todoLine(data) },
  ]
  return (
    <main className="flex flex-1 flex-col">
      <header className="relative bg-(--wedding-hero) px-6 pt-[calc(2.75rem+env(safe-area-inset-top)+var(--theme-pill-room,0px))] pb-9 text-center text-(--wedding-on-hero)">
        <Link
          href="/wedding/settings"
          aria-label="Settings"
          className="absolute top-[calc(1.25rem+env(safe-area-inset-top)+var(--theme-pill-room,0px))] right-3 flex size-11 items-center justify-center rounded-full text-(--wedding-on-hero-muted)"
        >
          <SettingsIcon aria-hidden className="size-5" />
        </Link>
        <h1 className="sr-only">Wedding Planner</h1>
        <p className="text-xs tracking-[0.16em] text-(--wedding-on-hero-muted) uppercase">
          Our wedding
        </p>
        <Countdown data={data} today={today} />
      </header>
      <nav aria-label="Planner" className="flex flex-col px-6 pt-3">
        {sections.map(({ href, label, line }) => (
          <Link
            key={href}
            href={href}
            className="flex min-h-[76px] flex-col justify-center border-b py-2"
          >
            <span className="wedding-display text-[22px] font-semibold">{label}</span>
            <span className="text-[13px] text-muted-foreground">{line}</span>
          </Link>
        ))}
      </nav>
    </main>
  )
}
