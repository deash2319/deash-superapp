import { addDays, dateKey, daysBetween, fromDateKey, startOfDay } from './calendar-day.entity'
import type { ListedEvent } from './calendar-day-events.entity'
import {
  draftOf,
  fallsOnDay,
  isSeveralDays,
  skipOccurrence,
  type CalendarEvent,
  type EventDraft,
} from './calendar-event.entity'
import { compactTime, rangeLabel, weekdayDate } from './calendar-label.entity'
import { atMinute, minuteOf } from './calendar-week-layout.entity'

// Moving an event by hand: what it becomes when it is dragged to another day or time, and what
// that means for the rest of a repeat (ADR-0027). Nothing here saves anything.

/** Dragging goes in steps of a quarter hour, which is also the shortest event it makes. */
export const MOVE_STEP_MINUTES = 15

const LAST_START = 24 * 60 - MOVE_STEP_MINUTES

/** The event as it is on the day it was picked: one repeat stands on its own, as a one-off. */
export const occurrenceDraft = ({ event, day }: Pick<ListedEvent, 'event' | 'day'>): EventDraft => {
  const draft = draftOf(event)
  if (!event.recurrence) return draft
  // A timed repeat is already on its day; an all-day one is stored on the first of the series.
  const when = event.isAllDay ? { startsAt: startOfDay(day), endsAt: startOfDay(day) } : {}
  return { ...draft, ...when, recurrence: null, recursUntil: null }
}

const hasTime = (draft: EventDraft) => !draft.isAllDay && !draft.dayPeriod

const lengthOf = ({ startsAt, endsAt }: Pick<EventDraft, 'startsAt' | 'endsAt'>) =>
  endsAt && endsAt.getTime() - startsAt.getTime()

/** The same event so many days and minutes on. It keeps its length, and its start stays in the day. */
export const shiftedBy = (
  draft: EventDraft,
  { days = 0, minutes = 0 }: { days?: number; minutes?: number },
): EventDraft => {
  if (!hasTime(draft)) {
    return {
      ...draft,
      startsAt: addDays(draft.startsAt, days),
      endsAt: draft.endsAt && addDays(draft.endsAt, days),
    }
  }
  const minute = Math.min(LAST_START, Math.max(0, minuteOf(draft.startsAt) + minutes))
  const startsAt = atMinute(addDays(draft.startsAt, days), minute)
  const length = lengthOf(draft)
  return {
    ...draft,
    startsAt,
    endsAt: length === null ? null : new Date(startsAt.getTime() + length),
  }
}

/** An all-day, am or pm event dropped among the hours: it starts there, and has no end yet. */
export const atTimeOf = (draft: EventDraft, day: Date, minute: number): EventDraft => {
  const step = Math.floor(minute / MOVE_STEP_MINUTES) * MOVE_STEP_MINUTES
  const startsAt = atMinute(day, Math.min(LAST_START, Math.max(0, step)))
  return { ...draft, isAllDay: false, dayPeriod: null, startsAt, endsAt: null }
}

/** The end dragged to a time on a day, which for a night is the morning after. */
export const endingAt = (draft: EventDraft, day: Date, minute: number): EventDraft => {
  const end = atMinute(day, Math.round(minute / MOVE_STEP_MINUTES) * MOVE_STEP_MINUTES)
  const shortest = new Date(draft.startsAt.getTime() + MOVE_STEP_MINUTES * 60_000)
  return { ...draft, endsAt: end > shortest ? end : shortest }
}

/** True when both are on at the same time, whatever else differs. */
export const isSameTime = (a: EventDraft, b: EventDraft) =>
  a.isAllDay === b.isAllDay &&
  a.dayPeriod === b.dayPeriod &&
  a.startsAt.getTime() === b.startsAt.getTime() &&
  (a.endsAt?.getTime() ?? null) === (b.endsAt?.getTime() ?? null)

/** The calendar with one event where it would go; of a repeat only the picked day moves. */
export const withMove = (
  events: readonly CalendarEvent[],
  { event, day }: Pick<ListedEvent, 'event' | 'day'>,
  draft: EventDraft,
): CalendarEvent[] =>
  events.flatMap((item) => {
    if (item.id !== event.id) return [item]
    const moved = { ...item, ...draft }
    return item.recurrence
      ? [
          { ...item, skippedDates: skipOccurrence(item, day) },
          { ...moved, skippedDates: [] },
        ]
      : [moved]
  })

/** The date nearest to one that is the same day of the month, or of the year, as another. */
const nearestLike = (near: Date, like: Date, recurrence: CalendarEvent['recurrence']) => {
  const [year, month] = [near.getFullYear(), near.getMonth()]
  const candidates =
    recurrence === 'monthly'
      ? [-1, 0, 1].map((by) => new Date(year, month + by, like.getDate()))
      : [-1, 0, 1].map((by) => new Date(year + by, like.getMonth(), like.getDate()))
  const [nearest = near] = candidates.sort(
    (a, b) => Math.abs(daysBetween(near, a)) - Math.abs(daysBetween(near, b)),
  )
  return nearest
}

/**
 * A whole series, moved the way one of its days was: the start, the end, the last day and every day
 * taken out go the same number of days. Months and years differ in length, so there each date goes
 * to the one like the day it was dropped on, or the picked repeat would not land there.
 */
export const movedSeries = (
  series: CalendarEvent,
  day: Date,
  target: EventDraft,
): { draft: EventDraft; skippedDates: string[] } => {
  const days = daysBetween(day, target.startsAt)
  const isByDate = series.recurrence === 'monthly' || series.recurrence === 'yearly'
  const shift = (date: Date) => {
    const near = addDays(startOfDay(date), days)
    return isByDate && days !== 0 ? nearestLike(near, target.startsAt, series.recurrence) : near
  }

  const startsAt = atMinute(shift(series.startsAt), minuteOf(target.startsAt))
  const length = lengthOf(target)
  const until = series.recursUntil && addDays(series.recursUntil, days)
  const last = series.recursUntil && fallsOnDay(series, series.recursUntil)
  const lastDay = last && series.recursUntil ? shift(series.recursUntil) : null
  return {
    draft: {
      ...draftOf(series),
      isAllDay: target.isAllDay,
      dayPeriod: target.dayPeriod,
      startsAt,
      endsAt: target.isAllDay
        ? startsAt
        : length === null
          ? null
          : new Date(startsAt.getTime() + length),
      recursUntil: until && lastDay && lastDay > until ? lastDay : until,
    },
    skippedDates: series.skippedDates.map((key) => dateKey(shift(fromDateKey(key)))),
  }
}

/** "Fri, Jan 1, 7:30pm": where an event went, or would go. */
export const moveLabel = (draft: EventDraft) => {
  if (isSeveralDays({ ...draft, skippedDates: [] }) && draft.endsAt) {
    return rangeLabel(draft.startsAt, draft.endsAt)
  }
  const day = weekdayDate(draft.startsAt)
  if (draft.isAllDay) return day
  return `${day}, ${draft.dayPeriod ?? compactTime(draft.startsAt)}`
}
