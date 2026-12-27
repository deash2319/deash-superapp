/**
 * Day arithmetic for the Cards tab's checks, on `YYYY-MM-DD` keys only. It counts in UTC, so a
 * day is always 24 hours and a clock change or the phone's time zone never moves a date.
 */

const pad = (value: number, width = 2) => String(value).padStart(width, '0')

/** `YYYY-MM-DD` from a year, a month (1 to 12) and a day of the month. */
export const dayKeyOf = (year: number, month: number, day: number) =>
  `${pad(year, 4)}-${pad(month)}-${pad(day)}`

/** The year, month (1 to 12) and day of a `YYYY-MM-DD` key. */
export const partsOf = (dayKey: string) => {
  const [year = 0, month = 1, day = 1] = dayKey.split('-').map(Number)
  return { year, month, day }
}

/** How many days a month has: 28 or 29 for February, by the leap-year rule. */
export const daysInMonth = (year: number, month: number) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate()

/** The day in that month, or its last day when the month is shorter (the 31st in April → 30). */
export const clampedDayKey = (year: number, month: number, day: number) =>
  dayKeyOf(year, month, Math.min(day, daysInMonth(year, month)))

/** A day key moved by whole days, forwards or back. */
export const addDays = (dayKey: string, days: number) => {
  const { year, month, day } = partsOf(dayKey)
  const moved = new Date(Date.UTC(year, month - 1, day + days))
  return dayKeyOf(moved.getUTCFullYear(), moved.getUTCMonth() + 1, moved.getUTCDate())
}

/** The month before or after, as `{ year, month }`. */
export const shiftYearMonth = (year: number, month: number, by: number) => {
  const index = year * 12 + (month - 1) + by
  return { year: Math.floor(index / 12), month: (index % 12) + 1 }
}

/** `YYYY-MM` of a year and month. */
export const monthKeyOf = (year: number, month: number) => `${pad(year, 4)}-${pad(month)}`

/** Whole days from one day key to another; negative when `to` comes first. */
export const daysBetween = (from: string, to: string) => {
  const a = partsOf(from)
  const b = partsOf(to)
  return Math.round(
    (Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / 86_400_000,
  )
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const

/** `3` → `March`. */
export const monthName = (month: number) => MONTH_NAMES[month - 1] ?? ''

/** `2027-03` → `March 2027`. */
export const monthYearLabel = (monthKey: string) => {
  const { year, month } = partsOf(`${monthKey}-01`)
  return `${monthName(month)} ${year}`
}

/** `2027-03-05` → `5 Mar 2027`, or `5 Mar` when it is in `thisYear`. */
export const shortDayLabel = (dayKey: string, thisYear?: number) => {
  const { year, month, day } = partsOf(dayKey)
  const label = `${day} ${monthName(month).slice(0, 3)}`
  return year === thisYear ? label : `${label} ${year}`
}
