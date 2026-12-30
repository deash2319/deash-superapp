import { addDays, dateKey, startOfDay } from './calendar-day.entity'
import { eventsOnDay, listDays, type ListedEvent } from './calendar-day-events.entity'
import { isSeveralDays, type CalendarEvent } from './calendar-event.entity'
import { listedTimeLabel, monthHeading, shortDate } from './calendar-label.entity'

// The laptop's List and Coming up: one row for each event, where a day's list repeats one that lasts.

/** A day in the list, with the events that have their row on it. */
export type ListDay = { day: Date; rows: ListedEvent[] }

/** A month's heading and its days that have something on. */
export type ListMonth = { heading: string; days: ListDay[] }

/**
 * What lasts longer than a day has one row: on the day it starts, or on the first day listed when
 * it had started by then.
 */
const isOwnRow = ({ event, isCarriedOver }: ListedEvent, day: Date, first: Date) => {
  if (day.getTime() === first.getTime()) return true
  if (isSeveralDays(event)) return startOfDay(event.startsAt).getTime() === day.getTime()
  return !isCarriedOver
}

/** Every event from one day to another, by month and day; empty days and months are left out. */
export const listMonths = (
  events: readonly CalendarEvent[],
  from: Date,
  until: Date,
): ListMonth[] => {
  const first = startOfDay(from)
  const months: ListMonth[] = []
  for (let day = first; day <= until; day = addDays(day, 1)) {
    const rows = eventsOnDay(events, day).filter((listed) => isOwnRow(listed, day, first))
    if (rows.length === 0) continue
    const heading = monthHeading(day.getFullYear(), day.getMonth())
    const month = months.at(-1)
    if (month?.heading === heading) month.days.push({ day, rows })
    else months.push({ heading, days: [{ day, rows }] })
  }
  return months
}

/** The last day the list reaches: the furthest one-off event, and at least `minDays` in all. */
export const listUntil = (events: readonly CalendarEvent[], from: Date, minDays: number) =>
  listDays(events, from, minDays).at(-1) ?? startOfDay(from)

/** A row's time: "until Jan 3" for what lasts several days, or as any day lists it. */
export const listRowTime = (listed: ListedEvent, day: Date) =>
  isSeveralDays(listed.event) && listed.event.endsAt
    ? `until ${shortDate(listed.event.endsAt)}`
    : listedTimeLabel(listed, day)

/** The first day at or after this one that the list has a row for; null when there is none. */
export const nextListedDay = (months: readonly ListMonth[], day: Date) => {
  const key = dateKey(day)
  const found = months.flatMap(({ days }) => days).find((listed) => dateKey(listed.day) >= key)
  return found?.day ?? null
}
