/** A calendar day in the phone's time zone, as `YYYY-MM-DD`. */
export type DateKey = string

const pad = (value: number) => String(value).padStart(2, '0')

export const toDateKey = (date: Date): DateKey =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

/** Local midnight of the day. */
export const fromDateKey = (key: DateKey) => {
  const [year = 0, month = 1, day = 1] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}

/** True for a real day written `YYYY-MM-DD` (so not `2030-02-30`). */
export const isDateKey = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && toDateKey(fromDateKey(value)) === value

export const addDaysToKey = (key: DateKey, days: number): DateKey => {
  const date = fromDateKey(key)
  date.setDate(date.getDate() + days)
  return toDateKey(date)
}

/** Whole days from one day to another; negative when `to` is earlier. */
export const daysBetween = (from: DateKey, to: DateKey) =>
  Math.round((fromDateKey(to).getTime() - fromDateKey(from).getTime()) / 86_400_000)

const LONG = new Intl.DateTimeFormat('en-SG', { day: 'numeric', month: 'long', year: 'numeric' })
const SHORT = new Intl.DateTimeFormat('en-SG', { day: 'numeric', month: 'short' })

/** "1 June 2030", for the wedding date. */
export const formatLongDate = (key: DateKey) => LONG.format(fromDateKey(key))

/** "1 Jun", for payment dates. */
export const formatShortDate = (key: DateKey) => SHORT.format(fromDateKey(key))
