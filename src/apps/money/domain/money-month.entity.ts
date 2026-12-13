/** A calendar month as `YYYY-MM`; days are `YYYY-MM-DD`. Both sort as text. */
export type MonthKey = string

const pad = (value: number) => String(value).padStart(2, '0')

/** `YYYY-MM-DD` in the device's time zone. */
export const toDayKey = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

export const monthOf = (date: Date): MonthKey => toDayKey(date).slice(0, 7)

/** The month a `YYYY-MM-DD` day falls in. */
export const monthOfDay = (dayKey: string): MonthKey => dayKey.slice(0, 7)

export const isDayKey = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && toDayKey(fromDayKey(value)) === value

/** Local midnight of a `YYYY-MM-DD` day. */
export const fromDayKey = (dayKey: string) => {
  const [year = 0, month = 1, day = 1] = dayKey.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export const shiftMonth = (month: MonthKey, by: number): MonthKey => {
  const [year = 0, index = 1] = month.split('-').map(Number)
  const shifted = new Date(year, index - 1 + by, 1)
  return monthOf(shifted)
}

/** `2026-11` → `November`; adds the year when it is not this year's month. */
export const monthLabel = (month: MonthKey, today: Date) => {
  const [year = 0, index = 1] = month.split('-').map(Number)
  const name = new Date(year, index - 1, 1).toLocaleString('en-SG', { month: 'long' })
  return year === today.getFullYear() ? name : `${name} ${year}`
}

/** `2026-11-03` → `3 Nov`. */
export const dayLabel = (dayKey: string) =>
  fromDayKey(dayKey).toLocaleString('en-SG', { day: 'numeric', month: 'short' })

/** Whole months from one month to a later one; 0 when it is the same month or earlier. */
export const monthsBetween = (from: MonthKey, to: MonthKey) => {
  const [fromYear = 0, fromIndex = 1] = from.split('-').map(Number)
  const [toYear = 0, toIndex = 1] = to.split('-').map(Number)
  return Math.max(0, (toYear - fromYear) * 12 + (toIndex - fromIndex))
}
