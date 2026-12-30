import { z } from 'zod'
import type { Badge } from '../domain/calendar-badge.entity'
import type { StoredEvent } from '../application/calendar-event.repository'
import type { CalendarEvent } from '../domain/calendar-event.entity'
import { DAY_PERIODS, RECURRENCES } from '../domain/calendar.constants'

/**
 * Turns database rows (snake_case, text dates) into the calendar's own shapes and back.
 * Rows are checked with zod on the way in, so a surprise from the database fails loudly here
 * instead of somewhere in a screen.
 */

// ---- Days in a time zone -------------------------------------------------------------------

const DAY_PARTS = new Map<string, Intl.DateTimeFormat>()

const dayFormat = (timeZone: string) => {
  const known = DAY_PARTS.get(timeZone)
  if (known) return known
  const format = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  })
  DAY_PARTS.set(timeZone, format)
  return format
}

/** The wall-clock reading of an instant in a time zone, as numbers. */
const wallClock = (instant: Date, timeZone: string) => {
  const parts = Object.fromEntries(
    dayFormat(timeZone)
      .formatToParts(instant)
      .map((part) => [part.type, part.value]),
  )
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  }
}

/** How far a time zone is ahead of UTC at an instant, in milliseconds. */
const offsetAt = (instant: Date, timeZone: string) => {
  const clock = wallClock(instant, timeZone)
  const asUtc = Date.UTC(
    clock.year,
    clock.month - 1,
    clock.day,
    clock.hour,
    clock.minute,
    clock.second,
  )
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000
}

/**
 * The `YYYY-MM-DD` day an instant falls on in a time zone. The phone sends "31 December" as
 * midnight on its own clock; the server runs in UTC, so it needs the phone's zone to read it.
 */
export const zonedDateKey = (instant: Date, timeZone: string) => {
  const { year, month, day } = wallClock(instant, timeZone)
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** Midnight at the start of a `YYYY-MM-DD` day in a time zone: the reverse of `zonedDateKey`. */
export const zonedMidnight = (key: string, timeZone: string) => {
  const [year = 0, month = 1, day = 1] = key.split('-').map(Number)
  const guess = Date.UTC(year, month - 1, day)
  const first = new Date(guess - offsetAt(new Date(guess), timeZone))
  // A clock change between the guess and the answer moves the offset; check once more.
  return new Date(guess - offsetAt(first, timeZone))
}

const HOUR_MS = 3_600_000

/**
 * The day an all-day or am/pm event is on. It is stored as midnight on the phone that added it,
 * so on a phone in another time zone the same instant is a different hour and often a different
 * day. Midnight somewhere names its day by itself: clocks run from 11 hours behind UTC to 13
 * ahead, so 13 hours later it is that day in UTC. In the few places outside that (Samoa, Kiribati)
 * an instant that is midnight on this phone keeps this phone's day.
 */
export const midnightDayKey = (instant: Date, timeZone: string) => {
  const { hour, minute } = wallClock(instant, timeZone)
  if (hour === 0 && minute === 0) return zonedDateKey(instant, timeZone)
  return new Date(instant.getTime() + 13 * HOUR_MS).toISOString().slice(0, 10)
}

/** An all-day event's stored midnight as midnight of the same day in `timeZone`. */
const sameDayMidnight = (instant: Date, timeZone: string) =>
  zonedMidnight(midnightDayKey(instant, timeZone), timeZone)

// ---- Rows ----------------------------------------------------------------------------------

/** Postgres sends timestamps as text; this reads them as Dates. */
const instant = z.string().transform((value) => new Date(value))

export const BADGE_COLUMNS = 'id, member_id, name, colour, position'

const badgeRowSchema = z.object({
  id: z.string(),
  member_id: z.string().nullable(),
  name: z.string(),
  colour: z.string(),
  position: z.number(),
})

export const toBadge = (row: unknown): Badge => {
  const parsed = badgeRowSchema.parse(row)
  return {
    id: parsed.id,
    memberId: parsed.member_id,
    name: parsed.name,
    colour: parsed.colour,
    position: parsed.position,
  }
}

/** A new badge row. `created_by` is left to the database, which fills in the signed-in person. */
export const toBadgeInsert = (badge: Badge, householdId: string) => ({
  id: badge.id,
  household_id: householdId,
  member_id: badge.memberId,
  name: badge.name,
  colour: badge.colour,
  position: badge.position,
})

/** The parts of a badge people can change. */
export const toBadgeChange = (badge: Badge) => ({
  name: badge.name,
  colour: badge.colour,
  position: badge.position,
})

export const EVENT_COLUMNS =
  'id, badge_id, title, is_all_day, day_period, starts_at, ends_at, recurrence, recurs_until, skipped_dates, location, notes, link, created_by, created_at'

/** With the row's last save, for reading an event in order to change it. */
export const STORED_EVENT_COLUMNS = `${EVENT_COLUMNS}, updated_at` as const

const eventRowSchema = z.object({
  id: z.string(),
  badge_id: z.string(),
  title: z.string(),
  is_all_day: z.boolean(),
  day_period: z.enum(DAY_PERIODS).nullable(),
  starts_at: instant,
  ends_at: instant.nullable(),
  recurrence: z.enum(RECURRENCES).nullable(),
  recurs_until: z.string().nullable(),
  skipped_dates: z.array(z.string()),
  location: z.string().nullable(),
  notes: z.string().nullable(),
  link: z.string().nullable(),
  created_by: z.string().nullable(),
  created_at: instant,
})

/** An event row as the calendar sees it, with whole days at midnight in `timeZone`. */
export const toEvent = (row: unknown, timeZone: string): CalendarEvent => {
  const parsed = eventRowSchema.parse(row)
  // A whole day is the same day everywhere; only an event with a time moves with the clock.
  const isWholeDay = parsed.is_all_day || parsed.day_period !== null
  const read = (at: Date) => (isWholeDay ? sameDayMidnight(at, timeZone) : at)
  return {
    id: parsed.id,
    title: parsed.title,
    badgeId: parsed.badge_id,
    isAllDay: parsed.is_all_day,
    dayPeriod: parsed.day_period,
    startsAt: read(parsed.starts_at),
    endsAt: parsed.ends_at && read(parsed.ends_at),
    recurrence: parsed.recurrence,
    recursUntil: parsed.recurs_until ? zonedMidnight(parsed.recurs_until, timeZone) : null,
    skippedDates: parsed.skipped_dates,
    location: parsed.location,
    notes: parsed.notes,
    link: parsed.link,
    createdBy: parsed.created_by,
    createdAt: parsed.created_at,
  }
}

const versionSchema = z.object({ updated_at: z.string() })

/**
 * An event read in order to change it. Its version is `updated_at` as the text Postgres sent: a
 * Date keeps milliseconds only, and would never match the row again.
 */
export const toStoredEvent = (row: unknown, timeZone: string): StoredEvent => ({
  ...toEvent(row, timeZone),
  version: versionSchema.parse(row).updated_at,
})

/** Everything about an event that a save can change. */
export const toEventChange = (event: CalendarEvent, timeZone: string) => ({
  badge_id: event.badgeId,
  title: event.title,
  is_all_day: event.isAllDay,
  day_period: event.dayPeriod,
  starts_at: event.startsAt.toISOString(),
  ends_at: event.endsAt?.toISOString() ?? null,
  recurrence: event.recurrence,
  recurs_until: event.recursUntil ? zonedDateKey(event.recursUntil, timeZone) : null,
  skipped_dates: [...event.skippedDates],
  location: event.location,
  notes: event.notes,
  link: event.link,
})

/** A new event row. `created_by` and `created_at` are left to the database. */
export const toEventInsert = (event: CalendarEvent, householdId: string, timeZone: string) => ({
  id: event.id,
  household_id: householdId,
  ...toEventChange(event, timeZone),
})

/** What a soft delete writes (ADR-0003): the row stays, marked deleted, with who and when. */
export const softDeleteColumns = (userId: string, at: Date) => ({
  is_deleted: true,
  deleted_at: at.toISOString(),
  deleted_by: userId,
})

/** What Undo writes: the row is live again. */
export const RESTORE_COLUMNS = { is_deleted: false, deleted_at: null, deleted_by: null } as const

const rowsSchema = z.array(z.record(z.string(), z.unknown()))

/** Reads one text column out of a list of rows, such as the event ids a person has seen. */
export const pickColumn = (rows: unknown, key: string): string[] =>
  rowsSchema.parse(rows).map((row) => z.string().parse(row[key]))
