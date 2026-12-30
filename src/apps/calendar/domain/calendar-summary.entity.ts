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
import {
  keyToUtc,
  nightsOf,
  shiftDayKey,
  startsListedOn,
  zonedClock,
} from './calendar-zoned-day.entity'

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

/** "Sun": the weekday of a `YYYY-MM-DD` day. */
const weekdayOf = (key: string) =>
  keyToUtc(key).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'short' })

/** "until 10am" on the last morning of a night; "until Sun 10am" on a day it runs right through. */
const untilTime = (
  event: CalendarEvent & { endsAt: Date },
  { start, day }: { start: string; day: string },
  timeZone: string,
) => {
  const end = zonedClock(event.endsAt, timeZone)
  const endDay = shiftDayKey(start, nightsOf(event, timeZone))
  const isMidnight = end.hour === 0 && end.minute === 0
  const isLastDay = day === (isMidnight ? shiftDayKey(endDay, -1) : endDay)
  return `until ${isLastDay ? '' : `${weekdayOf(endDay)} `}${compactClock(end)}`
}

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

// All-day first, then what is still running from an earlier day, then half-day, then by the time of
// day. A repeat keeps its first start time.
const sortKey = (event: CalendarEvent, isCarriedOver: boolean, timeZone: string) => {
  if (event.isAllDay) return -3
  if (isCarriedOver) return -2
  if (event.dayPeriod) return event.dayPeriod === 'am' ? -1 : 12 * 60
  const { hour, minute } = zonedClock(event.startsAt, timeZone)
  return hour * 60 + minute
}

/** The plans one day lists, each with the day it starts, in the order the summaries show them. */
const listingsOn = (events: readonly CalendarEvent[], day: string, timeZone: string) =>
  events
    .flatMap((event) =>
      startsListedOn(event, day, timeZone).map((start) => ({
        event,
        start,
        order: sortKey(event, start < day, timeZone),
      })),
    )
    .sort((a, b) => a.order - b.order || a.start.localeCompare(b.start))

/**
 * The plans on the given days, in order, each with its badge's name. A trip over several
 * days is listed once, on the first of the days, so a week's summary doesn't repeat it.
 * `isStartingOnly` leaves out what is still running from an earlier day.
 */
export const summaryItems = (
  events: readonly CalendarEvent[],
  badges: readonly Badge[],
  days: readonly string[],
  timeZone: string,
  { isStartingOnly = false } = {},
): SummaryItem[] => {
  const badgeName = new Map(badges.map((badge) => [badge.id, badge.name]))
  const listed = new Set<string>()
  return days.flatMap((day) =>
    listingsOn(events, day, timeZone)
      .filter(({ start }) => !isStartingOnly || start === day)
      .filter(({ event }) => !(isSpan(event) && listed.has(event.id)))
      .map(({ event, start }) => {
        listed.add(event.id)
        const { endsAt } = event
        return {
          day,
          time:
            start < day && endsAt
              ? untilTime({ ...event, endsAt }, { start, day }, timeZone)
              : summaryTime(event, timeZone),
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
