import { useState } from 'react'
import { addDays, dateKey } from '../../domain/calendar-day.entity'
import { eventsOnDay, listDays } from '../../domain/calendar-day-events.entity'
import { weekdayDate } from '../../domain/calendar-label.entity'
import { listMonths, listUntil, nextListedDay } from '../../domain/calendar-list.entity'
import { LIST_MIN_DAYS, WIDE_LIST_MIN_DAYS } from '../../domain/calendar.constants'
import { useCalendarPanel } from './use-calendar-panel.hook'
import { useShownCalendar } from './use-calendar-filter.hook'
import { useCalendarStore } from './use-calendar-store.hook'

/** Where the small month last sent the list. `count` tells two picks of one day apart. */
type Jump = { day: Date; count: number }

/** List's state and actions, for the phone and the laptop to draw. */
export const useCalendarList = () => {
  const { now } = useCalendarStore()
  const data = useShownCalendar()
  const panel = useCalendarPanel()
  const [jump, setJump] = useState<Jump | null>(null)

  /** Every day on the phone, each with all that is on it. */
  const sections = listDays(data.events, now, LIST_MIN_DAYS)
    .map((day) => ({ day, events: eventsOnDay(data.events, day) }))
    .filter((section) => section.events.length > 0)

  const furthest = listUntil(data.events, now, WIDE_LIST_MIN_DAYS)
  // Past what is planned there are only repeats: a month of them after the day picked is enough.
  const reach = jump ? addDays(jump.day, 31) : furthest
  /** One row for each event on the laptop, by month. */
  const months = listMonths(data.events, now, reach > furthest ? reach : furthest)

  const target = jump && nextListedDay(months, jump.day)
  const isElsewhere = jump && (!target || dateKey(target) !== dateKey(jump.day))

  return {
    data,
    now,
    panel,
    sections,
    months,
    jumpTo: (day: Date) => setJump((last) => ({ day, count: (last?.count ?? 0) + 1 })),
    /** The day to bring into view, and a number that changes with each pick. */
    target: target ? { day: target, count: jump?.count ?? 0 } : null,
    /** Said when the day picked has nothing on. */
    jumpNote: isElsewhere
      ? `Nothing on ${weekdayDate(jump.day)}.${target ? ` Next is ${weekdayDate(target)}.` : ''}`
      : '',
  }
}

export type CalendarListState = ReturnType<typeof useCalendarList>
