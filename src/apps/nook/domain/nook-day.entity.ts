/** A local day as `YYYY-MM-DD`: the day on the phone's clock, with no time zone in it. */
export type DateKey = string

const PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

const fromKey = (key: DateKey) => new Date(`${key}T00:00:00Z`)

/** Whether the text is a real day; 2027-02-30 is not. */
export const isDateKey = (value: string): value is DateKey => {
  if (!PATTERN.test(value)) return false
  const date = fromKey(value)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
}

/** The day a Date falls on where the code runs: the phone, in the browser. */
export const toDateKey = (date: Date): DateKey => {
  const two = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

export const addDaysToKey = (key: DateKey, days: number): DateKey => {
  const date = fromKey(key)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export const yearOf = (key: DateKey) => Number(key.slice(0, 4))

/** The month a day is in, 0 for January. */
export const monthOf = (key: DateKey) => Number(key.slice(5, 7)) - 1

/** "Dec 28", with the year when it is not this one: "Dec 28, 2026". */
export const formatDay = (key: DateKey, today: DateKey) =>
  new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    ...(yearOf(key) === yearOf(today) ? {} : { year: 'numeric' }),
  }).format(fromKey(key))
