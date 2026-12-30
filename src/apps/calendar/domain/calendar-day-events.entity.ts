import { addDays, daysBetween, isSameDay, startOfDay } from './calendar-day.entity'
import {
  fallsOnDay,
  occurrenceOn,
  type CalendarEvent,
  type EventOnDay,
} from './calendar-event.entity'
import { CARRIED_OVER_AFTER_HOUR } from './calendar.constants'

// Which events a day shows, on the phone's own clock. The phone summaries answer the same question
// for a time zone (`occursOnDayKey` in calendar-zoned-day); one table of cases in the tests holds the two together.

/** The part of an event that is on one day. */
export type TimedPart = {
  startsAt: Date
  /** Midnight when the event runs on into the next day; null when it has no end. */
  endsAt: Date | null
  /** True when it started on an earlier day. */
  isCarriedOver: boolean
}

/**
 * The part of a timed event on a day, or null: a party from 10pm to 2am has one on each day. One
 * that ends exactly at midnight has none on the next day. A repeat is placed on the day it starts
 * first (`occurrenceOn`), because it is stored on the first day of the series.
 */
export const timedPartsOn = (
  event: Pick<CalendarEvent, 'isAllDay' | 'dayPeriod' | 'startsAt' | 'endsAt'>,
  date: Date,
): TimedPart | null => {
  if (event.isAllDay || event.dayPeriod) return null
  const midnight = startOfDay(date)
  const nextMidnight = addDays(midnight, 1)
  if (event.startsAt >= nextMidnight) return null
  const endsAt = event.endsAt && event.endsAt > nextMidnight ? nextMidnight : event.endsAt
  if (event.startsAt >= midnight) {
    return { startsAt: event.startsAt, endsAt, isCarriedOver: false }
  }
  if (!endsAt || endsAt <= midnight) return null
  return { startsAt: midnight, endsAt, isCarriedOver: true }
}

/** A late night belongs to the evening before; a later day only lists what outlasts the early hours. */
const isListed = ({ endsAt, isCarriedOver }: TimedPart, day: Date) => {
  if (!isCarriedOver) return true
  const morning = startOfDay(day)
  morning.setHours(CARRIED_OVER_AFTER_HOUR)
  return endsAt !== null && endsAt > morning
}

/** An event as one day lists it. `day` is the day it starts when it is carried over from there. */
export type ListedEvent = EventOnDay & { isCarriedOver: boolean }

/** The parts of a timed event on a day: usually one or none; two when two nights of a repeat meet. */
const placedPartsOn = (event: CalendarEvent, day: Date) => {
  if (event.isAllDay || event.dayPeriod) return []
  const nights = event.endsAt ? daysBetween(event.startsAt, event.endsAt) : 0
  return Array.from({ length: nights + 1 }, (_, back) => addDays(day, -back))
    .filter((start) => fallsOnDay(event, start))
    .flatMap((start) => {
      const placed = occurrenceOn(event, start)
      const part = timedPartsOn(placed, day)
      if (!part) return []
      return [{ listed: { event: placed, day: start, isCarriedOver: part.isCarriedOver }, part }]
    })
}

/** Every timed event with a part on the day, short endings after midnight too: for an hour grid. */
export const timedListingsOn = (
  events: readonly CalendarEvent[],
  date: Date,
): { listed: ListedEvent; part: TimedPart }[] => {
  const day = startOfDay(date)
  return events.flatMap((event) => placedPartsOn(event, day))
}

/** How the day lists one event. */
const listingsOn = (event: CalendarEvent, day: Date): ListedEvent[] => {
  if (event.isAllDay || event.dayPeriod) {
    return fallsOnDay(event, day)
      ? [{ event: occurrenceOn(event, day), day, isCarriedOver: false }]
      : []
  }
  return placedPartsOn(event, day)
    .filter(({ part }) => isListed(part, day))
    .map(({ listed }) => listed)
}

/**
 * True if the lists show the event, or one of its repeats, on the given day. To ask whether a
 * repeat starts on a day, as taking one out does, use `fallsOnDay`.
 */
export const coversDay = (event: CalendarEvent, date: Date) =>
  listingsOn(event, startOfDay(date)).length > 0

/** All-day first, then by start time, so what is still running comes before the day's own. */
const compareListed = ({ event: a }: ListedEvent, { event: b }: ListedEvent) => {
  if (a.isAllDay !== b.isAllDay) return a.isAllDay ? -1 : 1
  return a.startsAt.getTime() - b.startsAt.getTime()
}

/** The events on one day, with repeats placed on the day they start, in display order. */
export const eventsOnDay = (events: readonly CalendarEvent[], date: Date): ListedEvent[] => {
  const day = startOfDay(date)
  return events.flatMap((event) => listingsOn(event, day)).sort(compareListed)
}

/** The last day the lists show a one-off event on. */
const lastDayOf = (event: CalendarEvent) => {
  const last = startOfDay(event.endsAt ?? event.startsAt)
  if (event.isAllDay || isSameDay(last, event.startsAt) || coversDay(event, last)) return last
  return addDays(last, -1)
}

/**
 * Days the list shows, starting today: at least `minDays`, and long enough to reach the
 * furthest one-off event. Repeats are not counted, or a daily event would stretch it forever.
 */
export const listDays = (events: readonly CalendarEvent[], today: Date, minDays: number) => {
  const first = startOfDay(today)
  const furthest = events.reduce(
    (count, event) =>
      event.recurrence ? count : Math.max(count, daysBetween(first, lastDayOf(event)) + 1),
    minDays,
  )
  return Array.from({ length: furthest }, (_, index) => addDays(first, index))
}

/** The next event that has not started yet, for the hub's next-event card (#11). */
export const nextEvent = (events: readonly CalendarEvent[], now: Date, lookAheadDays = 60) => {
  for (let offset = 0; offset < lookAheadDays; offset += 1) {
    const day = addDays(startOfDay(now), offset)
    const upcoming = eventsOnDay(events, day).find(({ event }) =>
      event.isAllDay || event.dayPeriod ? offset > 0 : event.startsAt >= now,
    )
    if (upcoming) return upcoming.event
  }
  return null
}
