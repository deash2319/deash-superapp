import { addDays, startOfDay } from './calendar-day.entity'
import { timedListingsOn, type ListedEvent } from './calendar-day-events.entity'
import type { CalendarEvent } from './calendar-event.entity'
import { layOutWeek } from './calendar-month-layout.entity'
import { DEFAULT_START_HOUR } from './calendar.constants'

// The hour grid of a week: where each event sits in its day, which lie side by side, and what an
// empty spot means. Positions are minutes after midnight; the screen turns them into pixels.

const HOUR = 60
const DAY_MINUTES = 24 * HOUR
const HALF_HOUR = 30

/** An event with no end time is drawn this long. */
export const OPEN_ENDED_MINUTES = HOUR

/** A shorter event is still drawn this tall, so it can be read and pressed. */
const MIN_BLOCK_MINUTES = HALF_HOUR

/** How many events lie side by side before the rest are only counted. */
const LANES = 2

/** The row above the grid grows to this many lines. */
const ANY_TIME_MAX_LINES = 3

export type HourBlock = {
  listed: ListedEvent
  from: number
  to: number
  /** 0, or 1 for the one lying partly over it. */
  lane: number
  /** False when nobody said when it ends; it is then drawn an hour long, open at the bottom. */
  hasEnd: boolean
}

/** Events there was no room for: how many, and what they would have lain on. */
export type HiddenBlocks = {
  from: number
  to: number
  count: number
  /** Where the event lying over the other ends: the count goes at its foot, clear of its title. */
  foot: number
}

/** The seven days of the week that holds the day, Monday first. */
export const weekOf = (date: Date) => {
  const day = startOfDay(date)
  const monday = addDays(day, -((day.getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index))
}

/** Minutes after midnight, by the clock on the wall. */
export const minuteOf = (date: Date) => date.getHours() * HOUR + date.getMinutes()

/** The time on a day that is so many minutes after midnight; 24 hours is the next midnight. */
export const atMinute = (day: Date, minute: number) => {
  const time = startOfDay(day)
  time.setHours(0, minute)
  return time
}

const blocksOn = (events: readonly CalendarEvent[], day: Date): Omit<HourBlock, 'lane'>[] =>
  timedListingsOn(events, day).map(({ listed, part }) => {
    const start = part.isCarriedOver ? 0 : minuteOf(part.startsAt)
    const end = part.endsAt
      ? part.endsAt >= addDays(startOfDay(day), 1)
        ? DAY_MINUTES
        : minuteOf(part.endsAt)
      : start + OPEN_ENDED_MINUTES
    const to = Math.min(DAY_MINUTES, Math.max(end, start + MIN_BLOCK_MINUTES))
    return {
      listed,
      from: Math.min(start, to - MIN_BLOCK_MINUTES),
      to,
      hasEnd: part.endsAt !== null,
    }
  })

/**
 * Where the grid opens: 9am, or an hour before the first event of the week when that is earlier. A
 * night that ends in the small hours doesn't count, or the week would open at midnight for it.
 */
export const openingMinute = (events: readonly CalendarEvent[], days: readonly Date[]) => {
  const starts = days.flatMap((day) =>
    blocksOn(events, day)
      .filter(({ listed }) => !listed.isCarriedOver)
      .map(({ from }) => from),
  )
  return Math.max(0, Math.min(DEFAULT_START_HOUR * HOUR, ...starts.map((from) => from - HOUR)))
}

/**
 * A day's column. Of events at the same time the later lies partly over the earlier; from the third
 * on they are only counted.
 */
export const layOutHours = (events: readonly CalendarEvent[], day: Date) => {
  const blocks: HourBlock[] = []
  const more: HiddenBlocks[] = []
  /** When each lane is free again. */
  const free = Array.from({ length: LANES }, () => 0)
  const inOrder = blocksOn(events, day).sort((a, b) => a.from - b.from || b.to - a.to)
  for (const block of inOrder) {
    const lane = free.findIndex((minute) => minute <= block.from)
    if (lane !== -1) {
      free[lane] = block.to
      blocks.push({ ...block, lane })
      continue
    }
    const last = more.at(-1)
    if (last && block.from < last.to) {
      last.count += 1
      last.to = Math.max(last.to, block.to)
    } else
      more.push({ from: block.from, to: block.to, count: 1, foot: free[LANES - 1] ?? block.to })
  }
  return { blocks, more }
}

/** The week's all-day, am, pm and several-day events, which sit in a row above the hours. */
export const anyTimeOf = (events: readonly CalendarEvent[], days: readonly Date[]) => {
  const untimed = events.filter((event) => event.isAllDay || event.dayPeriod !== null)
  const { bars, cells } = layOutWeek(untimed, days, untimed.length + 2)
  const needed = Math.max(
    0,
    ...bars.map(({ line }) => line + 1),
    ...cells.flatMap(({ rows }) => rows.map(({ line }) => line + 1)),
  )
  if (needed <= ANY_TIME_MAX_LINES) return { bars, cells, lines: Math.max(1, needed) }
  return { ...layOutWeek(untimed, days, ANY_TIME_MAX_LINES), lines: ANY_TIME_MAX_LINES }
}

/** A stretch of a day picked in the grid, for a new event. */
export type Slot = { startsAt: Date; endsAt: Date }

/**
 * What pressing an empty spot means: the half hour under it, for an hour. After a drag, every half
 * hour from one end to the other, whichever way it went.
 */
export const slotBetween = (day: Date, pressed: number, released = pressed): Slot => {
  const floor = (minute: number) => Math.floor(minute / HALF_HOUR) * HALF_HOUR
  const from = Math.min(DAY_MINUTES - HALF_HOUR, floor(Math.min(pressed, released)))
  const to = floor(Math.max(pressed, released)) + HALF_HOUR
  const end = pressed === released ? from + OPEN_ENDED_MINUTES : to
  return { startsAt: atMinute(day, from), endsAt: atMinute(day, Math.min(DAY_MINUTES, end)) }
}
