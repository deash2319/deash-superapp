import 'server-only'
import type { AssistantContext, AssistantSource } from '@/lib/assistant/assistant.types'
import { wallClockIn } from '@/lib/time-zone/wall-clock'
import type { WeddingOverview } from '../application/wedding-get-overview.use-case'
import {
  CATEGORY_LABELS,
  RSVP_LABELS,
  SIDE_LABELS,
  type WeddingEvent,
} from '../domain/wedding.constants'
import { formatMoney } from '../domain/wedding-amount.entity'
import { dinnerCounts, dinnerPlanOf } from '../domain/wedding-dinner.entity'
import { isPaid, paymentStatus, paymentStatusLabel } from '../domain/wedding-expense.entity'
import { answerFor, dietaryText, guestsOf, isInvitedTo } from '../domain/wedding-invite.entity'
import { daysToGo } from '../domain/wedding-settings.entity'
import { budgetSummary, guestCounts, seatingCounts } from '../domain/wedding-summary.entity'
import { splitTodos } from '../domain/wedding-todo.entity'
import { vendorMoney } from '../domain/wedding-vendor.entity'
import { openWedding } from './wedding.queries'

/** Open to-dos and payments listed at most, so the plan read stays small. */
export const OPEN_TODOS = 25
export const UNPAID_PAYMENTS = 15

/**
 * The whole household planner, read as the person asking so row-level security decides what
 * the assistant sees. Everything in it is shared by both of you (ADR-0013). Read only.
 */
const loadWedding = async () => {
  const app = await openWedding()
  if (!app.ok) throw new Error(`wedding: ask read failed: ${app.error}`)
  return app.value.getOverview()
}

const money = (cents: number | null) => (cents === null ? null : formatMoney(cents))

/** The asker's day, `YYYY-MM-DD`, in their time zone. */
export const todayIn = ({ now, timeZone }: Pick<AssistantContext, 'now' | 'timeZone'>) =>
  wallClockIn(timeZone, now).slice(0, 10)

/**
 * The plan at a glance: the date and countdown, the budget, guest and dinner numbers, open
 * to-dos, payments still to make and each vendor's money. No phone numbers or guest codes.
 */
export const summarisePlan = (overview: WeddingOverview, today: string) => {
  const { settings, invites, guests, tables, vendors, expenses, todos } = overview
  const listed = new Set(invites.map((invite) => invite.id))
  const people = guests.filter((guest) => listed.has(guest.inviteId))
  const dinner = dinnerCounts(people)
  const { open, done } = splitTodos(todos)
  const unpaid = expenses
    .filter((expense) => !isPaid(expense))
    .sort((a, b) => (a.dueOn ?? '9999').localeCompare(b.dueOn ?? '9999'))
  return {
    today,
    weddingDate: settings.weddingDate,
    daysToGo: daysToGo(settings, today),
    budget: (({ budgetCents, paidCents, toPayCents, leftCents }) => ({
      budget: money(budgetCents),
      paid: money(paidCents),
      stillToPay: money(toPayCents),
      left: money(leftCents),
    }))(budgetSummary(expenses, settings.budgetCents)),
    guests: guestCounts(invites, guests),
    dinner: {
      headcount: dinner.headcount,
      venueLimit: settings.dinnerPaxLimit,
      waitlist: dinner.maybe,
      headcountIfWaitlistComes: dinner.withMaybes,
      bySide: dinner.bySide,
    },
    seating: seatingCounts(invites, guests, tables),
    todos: {
      open: open.slice(0, OPEN_TODOS).map((todo) => todo.title),
      openCount: open.length,
      doneCount: done.length,
    },
    paymentsToMake: unpaid.slice(0, UNPAID_PAYMENTS).map((expense) => ({
      what: expense.description,
      category: CATEGORY_LABELS[expense.category],
      amount: formatMoney(expense.amountCents),
      due: expense.dueOn,
      status: paymentStatusLabel(paymentStatus(expense, today)),
    })),
    vendors: vendors.map((vendor) => {
      const owed = vendorMoney(vendor.id, expenses)
      return {
        name: vendor.name,
        category: CATEGORY_LABELS[vendor.category],
        paid: formatMoney(owed.paidCents),
        stillToPay: formatMoney(owed.toPayCents),
        nextDue: owed.nextDueOn,
      }
    }),
  }
}

/**
 * One short line per person on the list, by group: their church and dinner answers, what they're
 * invited to, their
 * dinner plan, table, dietary needs, whose side and their circles. Lines, not objects, so the
 * whole list fits the AI's data budget. No phone numbers or guest-page codes.
 */
export const summariseGuests = (overview: WeddingOverview) => {
  const { invites, guests, tables, categories, guestCategories } = overview
  const tableNames = new Map(tables.map((table) => [table.id, table.name]))
  const circleNames = new Map(categories.map((category) => [category.id, category.name]))
  const circlesOf = (guestId: string) =>
    guestCategories
      .filter((link) => link.guestId === guestId)
      .flatMap((link) => circleNames.get(link.categoryId) ?? [])
  const lines = invites.flatMap((invite) =>
    guestsOf(invite.id, guests).map((guest) => {
      const invitedTo = [guest.attendsChurch && 'church', guest.attendsDinner && 'dinner']
        .filter(Boolean)
        .join(' + ')
      const answer = (event: WeddingEvent) =>
        isInvitedTo(guest, event)
          ? `${event} ${RSVP_LABELS[answerFor(guest, event).rsvp].toLowerCase()}`
          : `${event} not invited`
      const plan = dinnerPlanOf(guest)
      const parts = [
        `group: ${invite.name}`,
        answer('church'),
        answer('dinner'),
        `invited to ${invitedTo || 'nothing (not inviting)'}`,
        `dinner plan ${plan === 'maybe' ? 'waitlist' : plan}`,
        guest.tableId ? `table ${tableNames.get(guest.tableId) ?? '?'}` : null,
        dietaryText(guest),
        `side ${SIDE_LABELS[guest.side]}`,
        circlesOf(guest.id).length > 0 ? `circles: ${circlesOf(guest.id).join(', ')}` : null,
      ]
      return `${guest.name}: ${parts.filter(Boolean).join('; ')}`
    }),
  )
  return { people: lines.length, guests: lines }
}

type AppNames = { slug: string; name: string }

/** What the Our Hub assistant may read from Wedding Planner: everything, all shared. */
export const createWeddingAssistantSource = ({ slug, name }: AppNames): AssistantSource => ({
  slug,
  name,
  reads: [
    {
      id: 'wedding.plan',
      label: `${name}: plan`,
      description:
        'The wedding plan, shared by both people: wedding date and days to go, budget (paid, ' +
        'still to pay, left), church and dinner answers counted apart, dinner headcount against the venue limit and waitlist, ' +
        'seating, open to-dos, payments still to make with due dates, and each vendor with ' +
        'what has been paid and is still owed.',
      run: async (context) => summarisePlan(await loadWedding(), todayIn(context)),
    },
    {
      id: 'wedding.guests',
      label: `${name}: guest list`,
      description:
        'Every person on the wedding guest list, one line each: their group, church and dinner answers, whether ' +
        'invited to church and dinner, dinner plan, table, dietary needs, whose side and their ' +
        'circles. Use for questions about a named guest or who is coming.',
      run: async () => summariseGuests(await loadWedding()),
    },
  ],
  suggestions: ['How many days until the wedding?', 'Who still needs to RSVP?'],
})
