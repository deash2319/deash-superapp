import { addDays, daysBetween, isSameDay, startOfDay } from './calendar-day.entity'
import type { ListedEvent } from './calendar-day-events.entity'
import type { CalendarEvent } from './calendar-event.entity'

/** "9am" or "9:30pm": lowercase, no space, as the old app wrote times. */
export const compactTime = (date: Date) => {
  const hours = date.getHours()
  const minutes = date.getMinutes()
  const period = hours >= 12 ? 'pm' : 'am'
  const hour = hours % 12 === 0 ? 12 : hours % 12
  return minutes === 0 ? `${hour}${period}` : `${hour}:${String(minutes).padStart(2, '0')}${period}`
}

/** An hour typed without am or pm, as the am/pm question shows it: "7" or "7:30". */
export const typedHour = (rawHour: number, minutes: number) => {
  const hour = rawHour % 12 === 0 ? 12 : rawHour % 12
  return minutes === 0 ? `${hour}` : `${hour}:${String(minutes).padStart(2, '0')}`
}

/** What an event's time column shows: "all day", "am", "9am–11am" or "7pm". */
export const timeLabel = (
  event: Pick<CalendarEvent, 'isAllDay' | 'dayPeriod' | 'startsAt' | 'endsAt'>,
) => {
  if (event.isAllDay) return 'all day'
  if (event.dayPeriod) return event.dayPeriod
  return event.endsAt
    ? `${compactTime(event.startsAt)}–${compactTime(event.endsAt)}`
    : compactTime(event.startsAt)
}

/**
 * The time column on one day: `timeLabel` on the day it starts, "until 10am" on a later one. While
 * it still runs past that day, the end is named with its weekday: "until Sun 10am".
 */
export const listedTimeLabel = (
  {
    event,
    isCarriedOver,
  }: Pick<ListedEvent, 'isCarriedOver'> & { event: Parameters<typeof timeLabel>[0] },
  day: Date,
) => {
  if (!isCarriedOver || !event.endsAt) return timeLabel(event)
  const until = compactTime(event.endsAt)
  if (event.endsAt <= addDays(startOfDay(day), 1)) return `until ${until}`
  const weekday = event.endsAt.toLocaleDateString('en-US', { weekday: 'short' })
  return `until ${weekday} ${until}`
}

/** "Aug 10". */
export const shortDate = (date: Date) =>
  date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

/** "Aug 10 – 16", or "Dec 28 – Jan 3" across two months. */
export const rangeLabel = (first: Date, last: Date) =>
  first.getMonth() === last.getMonth()
    ? `${shortDate(first)} – ${last.getDate()}`
    : `${shortDate(first)} – ${shortDate(last)}`

/** "Mon, Aug 24", to name one day of a repeating event. */
export const weekdayDate = (date: Date) =>
  date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })

/** "Today", "Tomorrow", or "Friday, Aug 14". */
export const dayHeading = (day: Date, today: Date) => {
  if (isSameDay(day, today)) return 'Today'
  if (isSameDay(day, addDays(today, 1))) return 'Tomorrow'
  return day.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
}

/**
 * When an event is, for the day it was opened on: "Friday, Aug 14, 7pm–9pm". A repeat is stored
 * once, on its first day, so the day has to come from what was tapped.
 */
export const whenLabel = (
  event: Pick<CalendarEvent, 'isAllDay' | 'dayPeriod' | 'startsAt' | 'endsAt' | 'recurrence'>,
  day: Date,
  now: Date,
) => {
  const first = event.recurrence ? day : event.startsAt
  const nights = event.isAllDay && event.endsAt ? daysBetween(event.startsAt, event.endsAt) : 0
  return nights > 0
    ? `${shortDate(first)} – ${shortDate(addDays(first, nights))}, all day`
    : `${dayHeading(first, now)}, ${timeLabel(event)}`
}

/** "Today", "Tomorrow" or "Fri": the day part of the quick-add preview. */
export const shortDay = (day: Date, today: Date) => {
  const heading = dayHeading(day, today)
  if (heading === 'Today' || heading === 'Tomorrow') return heading
  return day.toLocaleDateString('en-US', { weekday: 'short' })
}

/** "August 2026". */
export const monthHeading = (year: number, month: number) =>
  new Date(year, month, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

/** "Repeats weekly, until Dec 31, 2026"; empty for a one-off. */
export const recurrenceLabel = (event: Pick<CalendarEvent, 'recurrence' | 'recursUntil'>) => {
  if (!event.recurrence) return ''
  const base = `Repeats ${event.recurrence}`
  if (!event.recursUntil) return base
  const until = event.recursUntil.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
  return `${base}, until ${until}`
}
