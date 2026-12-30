import type { Badge } from './calendar-badge.entity'
import type { CalendarEvent } from './calendar-event.entity'
import { summaryItems } from './calendar-summary.entity'
import {
  daysUntil,
  fallsOnDayKey,
  shiftDayKey,
  startsListedOn,
  zonedClock,
} from './calendar-zoned-day.entity'

// For the hub's widgets, which are drawn on the server: like the summaries, days and times are
// read in the person's own time zone, never the server's.

/** How far ahead "next" looks; past that it says nothing is planned. */
const NEXT_DAYS = 60

/** Days to look through to be sure of finding a repeat's next day, skipped ones included. */
const REPEAT_DAYS = { daily: 60, weekly: 371, monthly: 400, yearly: 1465 } as const

const minutesOf = (instant: Date, timeZone: string) => {
  const { hour, minute } = zonedClock(instant, timeZone)
  return hour * 60 + minute
}

/**
 * The next plan that has not started: today's timed ones still to come, then the following days
 * in order. An all-day or half-day plan counts from tomorrow, as the app's own rule does. One
 * still running from an earlier day has started, so it is passed over.
 */
export const nextPlan = (
  events: readonly CalendarEvent[],
  badges: readonly Badge[],
  now: Date,
  timeZone: string,
) => {
  const today = zonedClock(now, timeZone).day
  const later = events.filter(
    (event) =>
      !event.isAllDay &&
      !event.dayPeriod &&
      minutesOf(event.startsAt, timeZone) >= minutesOf(now, timeZone),
  )
  const startingOn = (plans: readonly CalendarEvent[], day: string) =>
    summaryItems(plans, badges, [day], timeZone, { isStartingOnly: true })
  const [stillToday] = startingOn(later, today)
  if (stillToday) return stillToday
  for (let ahead = 1; ahead < NEXT_DAYS; ahead += 1) {
    const [first] = startingOn(events, shiftDayKey(today, ahead))
    if (first) return first
  }
  return null
}

/** How many plans each of the coming days lists, today first, as the month does. */
export const planCounts = (
  events: readonly CalendarEvent[],
  today: string,
  days: number,
  timeZone: string,
) =>
  Array.from({ length: days }, (_, ahead) => {
    const day = shiftDayKey(today, ahead)
    return { day, count: events.flatMap((event) => startsListedOn(event, day, timeZone)).length }
  })

/**
 * The next day an event falls on, today included; null once it is over. A trip under way is
 * today until its last day, and a repeat gives its next day that was not taken out. A night counts
 * from the evening it starts, never the morning after.
 */
export const nextDayOf = (event: CalendarEvent, today: string, timeZone: string): string | null => {
  const first = zonedClock(event.startsAt, timeZone).day
  if (!event.recurrence) {
    if (first >= today) return first
    return fallsOnDayKey(event, today, timeZone) ? today : null
  }
  const from = first > today ? first : today
  for (let ahead = 0; ahead <= REPEAT_DAYS[event.recurrence]; ahead += 1) {
    const day = shiftDayKey(from, ahead)
    if (fallsOnDayKey(event, day, timeZone)) return day
  }
  return null
}

/** An event you can count down to. */
export type CountdownChoice = { id: string; title: string; day: string; days: number }

/** Every event still to come, soonest first. */
export const countdownChoices = (
  events: readonly CalendarEvent[],
  today: string,
  timeZone: string,
): CountdownChoice[] =>
  events
    .flatMap((event) => {
      const day = nextDayOf(event, today, timeZone)
      return day ? [{ id: event.id, title: event.title, day, days: daysUntil(today, day) }] : []
    })
    .sort((a, b) => a.day.localeCompare(b.day) || a.title.localeCompare(b.title))
