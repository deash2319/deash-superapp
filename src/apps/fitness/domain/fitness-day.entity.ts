const pad = (value: number) => String(value).padStart(2, '0')

/** YYYY-MM-DD in local time, the format dates are stored in. */
export const toDayKey = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

/** HH:MM in local time, the format time inputs use. */
export const toTimeKey = (date: Date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`

/** Reads a date input and a time input as one local time; null when either is empty. */
export const fromDayAndTime = (day: string, time: string) => {
  if (!day || !time) return null
  const date = new Date(`${day}T${time}`)
  return Number.isNaN(date.getTime()) ? null : date
}

/** "Today", "Yesterday", or a short date such as "Mon 7 Dec". */
export const dayLabel = (date: Date, now: Date) => {
  const key = toDayKey(date)
  if (key === toDayKey(now)) return 'Today'
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  if (key === toDayKey(yesterday)) return 'Yesterday'
  return date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
}

/** "7:05 pm" in the phone's own clock style. */
export const timeLabel = (date: Date) =>
  date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

const SHORT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const LONG = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
const noonOf = (key: string) => new Date(`${key}T12:00`)

/** "28 Dec" for a YYYY-MM-DD. */
export const shortDay = (key: string) => SHORT.format(noonOf(key))

/** "Mon 28 Dec" for a YYYY-MM-DD. */
export const dayWithWeekday = (key: string) => LONG.format(noonOf(key))
