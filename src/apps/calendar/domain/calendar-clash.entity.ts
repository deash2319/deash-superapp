import { isSharedBadge, type Badge } from './calendar-badge.entity'
import { addDays, dateKey, isSameDay, startOfDay } from './calendar-day.entity'
import { timedListingsOn } from './calendar-day-events.entity'
import {
  fallsOnDay,
  occurrenceOn,
  type CalendarEvent,
  type EventDraft,
  type EventOnDay,
} from './calendar-event.entity'
import { compactTime, weekdayDate } from './calendar-label.entity'
import { CLASH_DAYS_AHEAD } from './calendar.constants'

// "You have dinner at 7pm": a hint while a plan is being made. It never stops anyone.

const HOUR_MS = 3_600_000

type Timed = Pick<CalendarEvent, 'startsAt' | 'endsAt'>

/** Nobody plans zero minutes, so with no end, or one at the start, an event counts for an hour. */
const endOf = ({ startsAt, endsAt }: Timed) =>
  endsAt && endsAt > startsAt ? endsAt.getTime() : startsAt.getTime() + HOUR_MS

/** One that starts as the other ends is no clash. */
const overlaps = (a: Timed, b: Timed) =>
  a.startsAt.getTime() < endOf(b) && b.startsAt.getTime() < endOf(a)

type ClashOptions = {
  /** Every event, those a filter hides too. */
  events: readonly CalendarEvent[]
  badges: readonly Badge[]
  now: Date
  /** The event being edited or moved, which can't clash with itself. */
  ignoreId?: string
  /** The days already taken out of the series being edited. */
  skippedDates?: readonly string[]
}

/** The days the plan falls on: its own, or for a repeat the next 60 days' worth. */
const daysOf = (plan: CalendarEvent, now: Date) => {
  const first = startOfDay(plan.startsAt)
  if (!plan.recurrence) return [first]
  const today = startOfDay(now)
  const from = first > today ? first : today
  return Array.from({ length: CLASH_DAYS_AHEAD + 1 }, (_, index) => addDays(from, index)).filter(
    (day) => fallsOnDay(plan, day),
  )
}

/**
 * The first event a plan would overlap, on the day it does; null when it is free. A plan for one
 * person is compared with theirs and the shared ones, a shared plan with everyone's. Only events
 * with a time clash: am, pm and all day leave room.
 */
export const clashesWith = (
  draft: EventDraft,
  { events, badges, now, ignoreId, skippedDates = [] }: ClashOptions,
): EventOnDay | null => {
  if (draft.isAllDay || draft.dayPeriod) return null
  const isShared = (badgeId: string) =>
    badges.some((badge) => badge.id === badgeId && isSharedBadge(badge))
  const others = events.filter(
    (event) =>
      event.id !== ignoreId &&
      (isShared(draft.badgeId) || event.badgeId === draft.badgeId || isShared(event.badgeId)),
  )
  if (others.length === 0) return null

  const plan: CalendarEvent = {
    ...draft,
    id: 'plan',
    skippedDates,
    createdBy: null,
    createdAt: draft.startsAt,
  }
  for (const day of daysOf(plan, now)) {
    const placed = occurrenceOn(plan, day)
    const last = startOfDay(new Date(endOf(placed)))
    const found: EventOnDay[] = []
    // From the day before: something with no end that starts late can reach over midnight.
    for (let on = addDays(day, -1); on <= last; on = addDays(on, 1)) {
      for (const { listed } of timedListingsOn(others, on)) {
        if (overlaps(placed, listed.event)) found.push({ event: listed.event, day: listed.day })
      }
    }
    const [first] = found.sort((a, b) => a.event.startsAt.getTime() - b.event.startsAt.getTime())
    if (first) return first
  }
  return null
}

type ClashLabelOptions = { badges: readonly Badge[]; userId: string }

/** "You have dinner at 7pm", or "ash has …" for what is only the other person's. */
export const clashLabel = (
  { event, day }: EventOnDay,
  draft: Pick<EventDraft, 'startsAt' | 'recurrence'>,
  { badges, userId }: ClashLabelOptions,
) => {
  const badge = badges.find((item) => item.id === event.badgeId)
  const isYours = !badge || isSharedBadge(badge) || badge.memberId === userId
  const who = isYours ? 'You have' : `${badge.name} has`
  const beganBefore = !draft.recurrence && dateKey(day) < dateKey(draft.startsAt)
  if (beganBefore && event.endsAt) return `${who} ${event.title} until ${compactTime(event.endsAt)}`
  const on =
    draft.recurrence || !isSameDay(day, draft.startsAt) ? ` on ${weekdayDate(event.startsAt)}` : ''
  return `${who} ${event.title} at ${compactTime(event.startsAt)}${on}`
}
