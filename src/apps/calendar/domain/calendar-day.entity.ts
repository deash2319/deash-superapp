import { z } from 'zod'

// Calendar days follow the phone's local time, as in the old app: an all-day event is stored at local midnight.

const DAY_MS = 86_400_000

/** Midnight at the start of the given day, local time. */
export const startOfDay = (date: Date) => {
  const day = new Date(date)
  day.setHours(0, 0, 0, 0)
  return day
}

export const addDays = (date: Date, days: number) => {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

export const isSameDay = (a: Date, b: Date) => startOfDay(a).getTime() === startOfDay(b).getTime()

/** Whole days from `from` to `to`, counted by calendar date. */
export const daysBetween = (from: Date, to: Date) =>
  Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / DAY_MS)

/** Local `YYYY-MM-DD`, used for skipped dates and date inputs. Deliberately not UTC. */
export const dateKey = (date: Date) => {
  const yyyy = date.getFullYear()
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

/** The day in an address, such as `?day=2026-12-30`; null when it is not a real day. */
export const dayFromAddress = (day: string | undefined) => {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null
  const date = fromDateKey(day)
  // 31 February would quietly become a day in March.
  return dateKey(date) === day ? date : null
}

/** Reads a local `YYYY-MM-DD` (and optional `HH:MM`) back into a date. */
export const fromDateKey = (key: string, time = '00:00') => {
  const [y = 0, m = 1, d = 1] = key.split('-').map(Number)
  const [h = 0, min = 0] = time.split(':').map(Number)
  return new Date(y, m - 1, d, h, min, 0, 0)
}

/** Six weeks of days for a month grid, starting on the Monday on or before the 1st. */
export const monthMatrix = (year: number, month: number) => {
  const first = new Date(year, month, 1)
  // getDay() is 0 for Sunday; shifting makes Monday the first column.
  const offset = (first.getDay() + 6) % 7
  const gridStart = new Date(year, month, 1 - offset)
  return Array.from({ length: 6 }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => addDays(gridStart, week * 7 + day)),
  )
}

/** The month before or after, wrapping the year. */
export const shiftMonth = ({ year, month }: { year: number; month: number }, by: number) => {
  const moved = new Date(year, month + by, 1)
  return { year: moved.getFullYear(), month: moved.getMonth() }
}

const isTimeZone = (value: string) => {
  try {
    return Boolean(new Intl.DateTimeFormat('en', { timeZone: value }).resolvedOptions().timeZone)
  } catch {
    return false
  }
}

/**
 * The phone's time zone, like "Asia/Singapore". The server needs it to turn a day the phone
 * means ("repeat until 31 December") into a database date, because the server runs in UTC.
 */
export const timeZoneSchema = z.string().min(1).max(64).refine(isTimeZone)
