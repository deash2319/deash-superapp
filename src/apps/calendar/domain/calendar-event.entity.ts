import { z } from 'zod'
import { addDays, dateKey, startOfDay } from './calendar-day.entity'
import {
  DAY_PERIODS,
  MAX_TITLE_LENGTH,
  RECURRENCES,
  type DayPeriod,
  type Recurrence,
} from './calendar.constants'

/**
 * One thing on the calendar. A repeating event is stored once; `coversDay` expands it.
 * All-day and part-of-day events start at local midnight, as in the old app.
 */
export type CalendarEvent = {
  id: string
  title: string
  badgeId: string
  isAllDay: boolean
  /** Set for events pinned to half of the day with no exact time. */
  dayPeriod: DayPeriod | null
  startsAt: Date
  /** All-day: the last day (midnight). Timed: the end time. Null when open-ended. */
  endsAt: Date | null
  recurrence: Recurrence | null
  /** Last day a repeat can fall on; null repeats forever. */
  recursUntil: Date | null
  /** Local `YYYY-MM-DD` days removed from a series ("delete this one"). */
  skippedDates: readonly string[]
  location: string | null
  notes: string | null
  link: string | null
  createdBy: string | null
  createdAt: Date
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => (value === '' ? null : value))
    .nullable()

/** What can be saved for an event, from the quick-add box or the event sheet. */
export const eventDraftSchema = z
  .object({
    title: z.string().trim().min(1).max(MAX_TITLE_LENGTH),
    badgeId: z.string().min(1),
    isAllDay: z.boolean(),
    dayPeriod: z.enum(DAY_PERIODS).nullable(),
    startsAt: z.date(),
    endsAt: z.date().nullable(),
    recurrence: z.enum(RECURRENCES).nullable(),
    recursUntil: z.date().nullable(),
    location: optionalText(200),
    notes: optionalText(2000),
    link: optionalText(500).refine((value) => value === null || /^https?:\/\//i.test(value), {
      message: 'Links start with http:// or https://.',
    }),
  })
  .refine(({ isAllDay, dayPeriod }) => !(isAllDay && dayPeriod), {
    message: 'An all-day event has no am or pm.',
    path: ['dayPeriod'],
  })
  .refine(({ startsAt, endsAt }) => endsAt === null || endsAt >= startsAt, {
    message: 'An event cannot end before it starts.',
    path: ['endsAt'],
  })
  .refine(({ recurrence, recursUntil }) => recurrence !== null || recursUntil === null, {
    message: 'Only a repeating event has an end date for its repeats.',
    path: ['recursUntil'],
  })
export type EventDraft = z.infer<typeof eventDraftSchema>

/** The part of a stored event that an edit can change, without its skipped days or who added it. */
export const draftOf = (event: CalendarEvent): EventDraft => ({
  title: event.title,
  badgeId: event.badgeId,
  isAllDay: event.isAllDay,
  dayPeriod: event.dayPeriod,
  startsAt: event.startsAt,
  endsAt: event.endsAt,
  recurrence: event.recurrence,
  recursUntil: event.recursUntil,
  location: event.location,
  notes: event.notes,
  link: event.link,
})

/**
 * An event together with the day it was tapped on. A repeat is stored once, on its first day, so
 * the event alone cannot say which day someone means.
 */
export type EventOnDay = { event: CalendarEvent; day: Date }

type CoverageFields = Pick<
  CalendarEvent,
  'isAllDay' | 'startsAt' | 'endsAt' | 'recurrence' | 'recursUntil' | 'skippedDates'
>

const repeatsOn = (event: CoverageFields, day: Date) => {
  const anchor = startOfDay(event.startsAt)
  if (day < anchor) return false
  if (event.recursUntil && day > startOfDay(event.recursUntil)) return false
  if (event.skippedDates.includes(dateKey(day))) return false
  switch (event.recurrence) {
    case 'daily':
      return true
    case 'weekly':
      return day.getDay() === anchor.getDay()
    case 'monthly':
      return day.getDate() === anchor.getDate()
    case 'yearly':
      return day.getDate() === anchor.getDate() && day.getMonth() === anchor.getMonth()
    default:
      return false
  }
}

/** True if the event (or one of its repeats) falls on the given day. */
export const coversDay = (event: CoverageFields, date: Date) => {
  const day = startOfDay(date)
  if (event.recurrence) return repeatsOn(event, day)
  if (event.isAllDay) {
    const last = startOfDay(event.endsAt ?? event.startsAt)
    return day >= startOfDay(event.startsAt) && day <= last
  }
  return startOfDay(event.startsAt).getTime() === day.getTime()
}

/**
 * A repeating timed event moved to the given day, keeping its time, so it sorts and shows
 * right on every repeat rather than only the first.
 */
export const occurrenceOn = <E extends CalendarEvent>(event: E, day: Date): E => {
  if (!event.recurrence || event.isAllDay) return event
  const start = startOfDay(day)
  start.setHours(event.startsAt.getHours(), event.startsAt.getMinutes(), 0, 0)
  const length = event.endsAt ? event.endsAt.getTime() - event.startsAt.getTime() : null
  return {
    ...event,
    startsAt: start,
    endsAt: length === null ? null : new Date(start.getTime() + length),
  }
}

/** All-day first, then by start time. */
export const compareEvents = (a: CalendarEvent, b: CalendarEvent) => {
  if (a.isAllDay !== b.isAllDay) return a.isAllDay ? -1 : 1
  return a.startsAt.getTime() - b.startsAt.getTime()
}

/** The events on one day, with repeats placed on that day, in display order. */
export const eventsOnDay = <E extends CalendarEvent>(events: readonly E[], day: Date): E[] =>
  events
    .filter((event) => coversDay(event, day))
    .map((event) => occurrenceOn(event, day))
    .sort(compareEvents)

/** Removes one repeat from a series by skipping its day. */
export const skipOccurrence = (event: CalendarEvent, day: Date): readonly string[] =>
  Array.from(new Set([...event.skippedDates, dateKey(day)]))

/** "kiv" (keep in view) in a title marks a tentative plan; the old app showed it in italic green. */
export const isKiv = (title: string) => /\bkiv\b/i.test(title)

/**
 * Days the agenda lists, starting today: at least `minDays`, and long enough to reach the
 * furthest one-off event. Repeats are not counted, or a daily event would stretch it forever.
 */
export const agendaDays = (events: readonly CalendarEvent[], today: Date, minDays: number) => {
  const first = startOfDay(today)
  const furthest = events.reduce((count, event) => {
    if (event.recurrence) return count
    const last = event.isAllDay ? (event.endsAt ?? event.startsAt) : event.startsAt
    const span = Math.round((startOfDay(last).getTime() - first.getTime()) / 86_400_000) + 1
    return Math.max(count, span)
  }, minDays)
  return Array.from({ length: furthest }, (_, index) => addDays(first, index))
}

/** The next event that has not started yet, for the hub's next-event card (#11). */
export const nextEvent = <E extends CalendarEvent>(
  events: readonly E[],
  now: Date,
  lookAheadDays = 60,
) => {
  for (let offset = 0; offset < lookAheadDays; offset += 1) {
    const day = addDays(startOfDay(now), offset)
    const upcoming = eventsOnDay(events, day).find((event) =>
      event.isAllDay || event.dayPeriod ? offset > 0 : event.startsAt >= now,
    )
    if (upcoming) return upcoming
  }
  return null
}
