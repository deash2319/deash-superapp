/** A calendar day, `YYYY-MM-DD`, as the person's own clock had it. */
export type DayKey = string

const pad = (value: number) => String(value).padStart(2, '0')

export const toDayKey = (date: Date): DayKey =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

// Keys are counted in UTC, where every day has 24 hours, so a clock change never skips one.
const toUtc = (key: DayKey) => Date.parse(`${key}T00:00:00Z`)
const DAY_MS = 86_400_000

export const addDays = (key: DayKey, days: number): DayKey =>
  new Date(toUtc(key) + days * DAY_MS).toISOString().slice(0, 10)

export const daysBetween = (from: DayKey, to: DayKey) =>
  Math.round((toUtc(to) - toUtc(from)) / DAY_MS)

/** 0 for Monday to 6 for Sunday. */
export const weekdayOf = (key: DayKey) => (new Date(toUtc(key)).getUTCDay() + 6) % 7

export const mondayOf = (key: DayKey) => addDays(key, -weekdayOf(key))

/** Every day from one to another, both included. */
export const daysFrom = (from: DayKey, to: DayKey): DayKey[] =>
  Array.from({ length: Math.max(0, daysBetween(from, to) + 1) }, (_, index) => addDays(from, index))

/** Monday to Sunday of the week a day is in. */
export const weekOf = (key: DayKey) => daysFrom(mondayOf(key), addDays(mondayOf(key), 6))

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' })
  return (key: DayKey) => formatter.format(toUtc(key))
}
/** "28 Dec" */
export const shortDay = format({ day: 'numeric', month: 'short' })
/** "Mon 28 Dec" */
export const dayWithWeekday = format({ weekday: 'short', day: 'numeric', month: 'short' })
/** "Monday" */
export const weekdayName = format({ weekday: 'long' })
/** "Dec" */
export const monthName = format({ month: 'short' })
/** 28 */
export const dayOfMonth = (key: DayKey) => Number(key.slice(8))
