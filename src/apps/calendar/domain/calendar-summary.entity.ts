import type { Badge } from './calendar-badge.entity'
import type { CalendarEvent } from './calendar-event.entity'
import {
  SUMMARY_DUE_MINUTES,
  SUMMARY_KINDS,
  SUMMARY_MAX_LENGTH,
  SUMMARY_MAX_LINES,
  SUMMARY_TIMES,
  WEEK_SUMMARY_DAYS,
  type SummaryKind,
} from './calendar.constants'

// The phone summaries are built on the server, which runs in UTC, so days and times here are
// read in an explicit time zone instead of the phone's local clock that the screens use.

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

const keyToUtc = (key: string) => {
  const [year = 0, month = 1, day = 1] = key.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

/** The `YYYY-MM-DD` day `days` after another. */
export const shiftDayKey = (key: string, days: number) => {
  const date = keyToUtc(key)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/** The summaries it is time for on a clock in `timeZone`: usually none. */
export const dueSummaryKinds = (now: Date, timeZone: string): SummaryKind[] => {
  const { hour, minute } = zonedClock(now, timeZone)
  const minutes = hour * 60 + minute
  return SUMMARY_KINDS.filter((kind) => {
    const late = minutes - SUMMARY_TIMES[kind]
    return late >= 0 && late < SUMMARY_DUE_MINUTES
  })
}

/** The days a summary covers: today, or the 7 days after today. */
export const summaryDayKeys = (kind: SummaryKind, now: Date, timeZone: string): string[] => {
  const today = zonedClock(now, timeZone).day
  if (kind === 'today') return [today]
  return Array.from({ length: WEEK_SUMMARY_DAYS }, (_, index) => shiftDayKey(today, index + 1))
}

type CoverageFields = Pick<
  CalendarEvent,
  'isAllDay' | 'startsAt' | 'endsAt' | 'recurrence' | 'recursUntil' | 'skippedDates'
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

/** True if the event, or one of its repeats, falls on the `YYYY-MM-DD` day in a time zone. */
export const occursOnDayKey = (event: CoverageFields, key: string, timeZone: string) => {
  if (event.recurrence) return repeatsOn(event, key, timeZone)
  const first = zonedClock(event.startsAt, timeZone).day
  if (event.isAllDay) {
    const last = zonedClock(event.endsAt ?? event.startsAt, timeZone).day
    return key >= first && key <= last
  }
  return key === first
}

/** "9am" or "7:30pm", as the calendar writes times. */
const compactClock = ({ hour, minute }: { hour: number; minute: number }) => {
  const period = hour >= 12 ? 'pm' : 'am'
  const twelve = hour % 12 === 0 ? 12 : hour % 12
  return minute === 0
    ? `${twelve}${period}`
    : `${twelve}:${String(minute).padStart(2, '0')}${period}`
}

/** "Tue 16 Dec". */
export const summaryDayLabel = (key: string) =>
  keyToUtc(key).toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })

/** One line of a summary. */
export type SummaryItem = { day: string; time: string; title: string; badge: string }

const isSpan = (event: CalendarEvent) =>
  event.isAllDay &&
  !event.recurrence &&
  event.endsAt !== null &&
  event.endsAt.getTime() !== event.startsAt.getTime()

/** "all day", "am", "7pm–9pm" or "7pm"; a trip over several days says when it ends. */
const summaryTime = (event: CalendarEvent, timeZone: string) => {
  if (event.isAllDay) {
    return isSpan(event) && event.endsAt
      ? `all day to ${summaryDayLabel(zonedClock(event.endsAt, timeZone).day)}`
      : 'all day'
  }
  if (event.dayPeriod) return event.dayPeriod
  const start = compactClock(zonedClock(event.startsAt, timeZone))
  return event.endsAt ? `${start}–${compactClock(zonedClock(event.endsAt, timeZone))}` : start
}

// All-day first, then half-day, then by the time of day. A repeat keeps its first start time.
const sortKey = (event: CalendarEvent, timeZone: string) => {
  if (event.isAllDay) return -2
  if (event.dayPeriod) return event.dayPeriod === 'am' ? -1 : 12 * 60
  const { hour, minute } = zonedClock(event.startsAt, timeZone)
  return hour * 60 + minute
}

/**
 * The plans on the given days, in order, each with its badge's name. A trip over several
 * days is listed once, on the first of the days, so a week's summary doesn't repeat it.
 */
export const summaryItems = (
  events: readonly CalendarEvent[],
  badges: readonly Badge[],
  days: readonly string[],
  timeZone: string,
): SummaryItem[] => {
  const badgeName = new Map(badges.map((badge) => [badge.id, badge.name]))
  const listed = new Set<string>()
  return days.flatMap((day) =>
    events
      .filter((event) => occursOnDayKey(event, day, timeZone))
      .filter((event) => !(isSpan(event) && listed.has(event.id)))
      .sort((a, b) => sortKey(a, timeZone) - sortKey(b, timeZone))
      .map((event) => {
        listed.add(event.id)
        return {
          day,
          time: summaryTime(event, timeZone),
          title: event.title,
          badge: badgeName.get(event.badgeId) ?? '',
        }
      }),
  )
}

const plans = (count: number) => (count === 1 ? '1 plan' : `${count} plans`)

const line = (item: SummaryItem, withDay: boolean) => {
  const who = item.badge ? ` (${item.badge})` : ''
  const text = `${item.time} ${item.title}${who}`
  return withDay ? `${summaryDayLabel(item.day)}: ${text}` : text
}

const withMore = (lines: readonly string[], total: number) => {
  const more = total - lines.length
  return [...lines, ...(more > 0 ? [`+${more} more`] : [])].join('\n')
}

/**
 * As many whole plans as fit in one notification, then how many more there are. A first plan too
 * long to fit by itself is cut short, so there is always something to read.
 */
const summaryBody = (lines: readonly string[]) => {
  const fits = (count: number) =>
    withMore(lines.slice(0, count), lines.length).length <= SUMMARY_MAX_LENGTH
  const most = Math.min(lines.length, SUMMARY_MAX_LINES)
  const count = Array.from({ length: most }, (_, index) => most - index).find(fits)
  if (count) return withMore(lines.slice(0, count), lines.length)
  const [first = ''] = lines
  const room = SUMMARY_MAX_LENGTH - withMore([''], lines.length).length - 1
  return withMore([`${first.slice(0, room)}…`], lines.length)
}

/** What the phone shows, or null when there is nothing on, so an empty day sends nothing. */
export const summaryMessage = (kind: SummaryKind, items: readonly SummaryItem[]) => {
  if (items.length === 0) return null
  return {
    title:
      kind === 'today' ? `Today: ${plans(items.length)}` : `Next 7 days: ${plans(items.length)}`,
    body: summaryBody(items.map((item) => line(item, kind === 'week'))),
    url: '/calendar',
    tag: `calendar-summary-${kind}`,
  }
}

/** The test a person sends themselves from Settings. */
export const TEST_SUMMARY = {
  title: 'Calendar summaries are on',
  body: "This phone gets today's plans at 7:30 AM and the next 7 days at 9 PM.",
  url: '/calendar/settings',
  tag: 'calendar-summary-test',
}
