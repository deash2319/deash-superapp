import { daysBetween, monthMatrix, startOfDay } from './calendar-day.entity'
import { eventsOnDay, type ListedEvent } from './calendar-day-events.entity'
import { isSeveralDays, type CalendarEvent } from './calendar-event.entity'

// How a week of days side by side holds its events: bars across the days for what lasts several,
// and each day's own under and between them.

/** An event of several days, drawn as one bar across the days of a week. */
export type WeekBar = {
  event: CalendarEvent
  /** The first and last day it covers here, counted from 0. */
  from: number
  to: number
  /** Which line of the cells it sits on, counted from 0. */
  line: number
  /** True when it began before this week, or goes on after it. */
  startsBefore: boolean
  endsAfter: boolean
}

export type WeekCell = {
  day: Date
  /** The day's own events that have a line, and which. */
  rows: { listed: ListedEvent; line: number }[]
  /** How many more there are, bars included; the last line is free to say so. */
  more: number
}

/** The weeks of a month's grid, Monday first, without any that hold only other months' days. */
export const monthWeeks = (year: number, month: number) =>
  monthMatrix(year, month).filter((week) => week.some((day) => day.getMonth() === month))

/** Longer ones first among those that start together, so the short ones sit under them. */
const compareBars = (a: Omit<WeekBar, 'line'>, b: Omit<WeekBar, 'line'>) =>
  a.from - b.from || b.to - a.to

const barsIn = (events: readonly CalendarEvent[], days: readonly Date[]): WeekBar[] => {
  const [first] = days
  const last = days.at(-1)
  if (!first || !last) return []
  const crossing = events
    .filter(isSeveralDays)
    .map((event) => {
      const from = daysBetween(first, event.startsAt)
      const to = daysBetween(first, event.endsAt ?? event.startsAt)
      return {
        event,
        from: Math.max(0, from),
        to: Math.min(days.length - 1, to),
        startsBefore: from < 0,
        endsAfter: to > days.length - 1,
      }
    })
    .filter(({ from, to }) => from <= to)
    .sort(compareBars)

  /** The last day taken on each line. */
  const taken: number[] = []
  return crossing.map((bar) => {
    const free = taken.findIndex((lastDay) => lastDay < bar.from)
    const line = free === -1 ? taken.length : free
    taken[line] = bar.to
    return { ...bar, line }
  })
}

/**
 * Lays a week out in cells of so many lines (two or more). Bars never take the last line, so there
 * is always room to say how many more a day has.
 */
export const layOutWeek = (
  events: readonly CalendarEvent[],
  days: readonly Date[],
  lines: number,
): { bars: WeekBar[]; cells: WeekCell[] } => {
  const all = barsIn(events, days)
  const lastLine = Math.max(2, lines) - 1
  const bars = all.filter((bar) => bar.line < lastLine)
  const covers = (bar: WeekBar, index: number) => bar.from <= index && index <= bar.to

  const cells = days.map((date, index) => {
    const day = startOfDay(date)
    const own = eventsOnDay(events, day).filter(({ event }) => !isSeveralDays(event))
    const free = Array.from({ length: lastLine + 1 }, (_, line) => line).filter(
      (line) => !bars.some((bar) => bar.line === line && covers(bar, index)),
    )
    const hiddenBars = all.filter((bar) => bar.line >= lastLine && covers(bar, index)).length
    const isAllShown = hiddenBars === 0 && own.length <= free.length
    const usable = isAllShown ? free : free.filter((line) => line !== lastLine)
    const rows = usable.flatMap((line, order) => {
      const listed = own[order]
      return listed ? [{ listed, line }] : []
    })
    return { day, rows, more: own.length - rows.length + hiddenBars }
  })
  return { bars, cells }
}
