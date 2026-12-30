import type { CalendarEvent } from './calendar-event.entity'
import { CARRIED_OVER_AFTER_HOUR } from './calendar.constants'

// The phone summaries, Ask and the hub's widgets are built on the server, which runs in UTC, so days
// and times here are read in an explicit time zone instead of the phone's local clock that the
// screens use.

const FORMATS = new Map<string, Intl.DateTimeFormat>()

const clockFormat = (timeZone: string) => {
  const known = FORMATS.get(timeZone)
  if (known) return known
  const format = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
  FORMATS.set(timeZone, format)
  return format
}

/** The `YYYY-MM-DD` day and the hour and minute an instant shows in a time zone. */
export const zonedClock = (instant: Date, timeZone: string) => {
  const parts = Object.fromEntries(
    clockFormat(timeZone)
      .formatToParts(instant)
      .map((part) => [part.type, part.value]),
  )
  return {
    day: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  }
}

/** Midnight UTC of a `YYYY-MM-DD` day, for counting days and naming weekdays. */
export const keyToUtc = (key: string) => {
  const [year = 0, month = 1, day = 1] = key.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

/** The `YYYY-MM-DD` day `days` after another. */
export const shiftDayKey = (key: string, days: number) => {
  const date = keyToUtc(key)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

type CoverageFields = Pick<
  CalendarEvent,
  'isAllDay' | 'dayPeriod' | 'startsAt' | 'endsAt' | 'recurrence' | 'recursUntil' | 'skippedDates'
>

const repeatsOn = (event: CoverageFields, key: string, timeZone: string) => {
  const first = zonedClock(event.startsAt, timeZone).day
  if (key < first) return false
  if (event.recursUntil && key > zonedClock(event.recursUntil, timeZone).day) return false
  if (event.skippedDates.includes(key)) return false
  const anchor = keyToUtc(first)
  const day = keyToUtc(key)
  switch (event.recurrence) {
    case 'daily':
      return true
    case 'weekly':
      return day.getUTCDay() === anchor.getUTCDay()
    case 'monthly':
      return day.getUTCDate() === anchor.getUTCDate()
    case 'yearly':
      return day.getUTCDate() === anchor.getUTCDate() && day.getUTCMonth() === anchor.getUTCMonth()
    default:
      return false
  }
}

/** True if the event, or one of its repeats, is on the `YYYY-MM-DD` day in a time zone by its start. */
export const fallsOnDayKey = (event: CoverageFields, key: string, timeZone: string) => {
  if (event.recurrence) return repeatsOn(event, key, timeZone)
  const first = zonedClock(event.startsAt, timeZone).day
  if (event.isAllDay) {
    const last = zonedClock(event.endsAt ?? event.startsAt, timeZone).day
    return key >= first && key <= last
  }
  return key === first
}

/** Whole days from one `YYYY-MM-DD` day to another. */
export const daysUntil = (from: string, to: string) =>
  Math.round((keyToUtc(to).getTime() - keyToUtc(from).getTime()) / 86_400_000)

/** The days from an event's start to its end; for a repeat, how far each one's end is. */
export const nightsOf = (event: Pick<CalendarEvent, 'startsAt' | 'endsAt'>, timeZone: string) =>
  event.endsAt
    ? daysUntil(zonedClock(event.startsAt, timeZone).day, zonedClock(event.endsAt, timeZone).day)
    : 0

/** How many days after its start the lists still show a timed event; 0 for a late night. */
const daysCarriedOver = (event: CoverageFields, timeZone: string) => {
  if (event.isAllDay || event.dayPeriod || !event.endsAt) return 0
  const end = zonedClock(event.endsAt, timeZone)
  const isLateNight = end.hour * 60 + end.minute <= CARRIED_OVER_AFTER_HOUR * 60
  return Math.max(0, nightsOf(event, timeZone) - (isLateNight ? 1 : 0))
}

/**
 * The days on which the event's repeats listed on `key` start: that day itself, and earlier ones
 * for a night still running after 6am. The same rule as `eventsOnDay`, in a time zone.
 */
export const startsListedOn = (event: CoverageFields, key: string, timeZone: string) =>
  Array.from({ length: daysCarriedOver(event, timeZone) + 1 }, (_, back) =>
    shiftDayKey(key, -back),
  ).filter((start) => fallsOnDayKey(event, start, timeZone))

/** True if a summary lists the event, or one of its repeats, on the day in a time zone. */
export const occursOnDayKey = (event: CoverageFields, key: string, timeZone: string) =>
  startsListedOn(event, key, timeZone).length > 0
