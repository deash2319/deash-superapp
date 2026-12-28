const MINUTE_MS = 60_000
const DAY_MS = 86_400_000

/** Midnight at the start of the date's day, in the device's time zone. */
export const startOfDay = (date: Date) => {
  const day = new Date(date)
  day.setHours(0, 0, 0, 0)
  return day
}

/** Calendar days, so a day that gains or loses an hour for daylight saving still counts as one. */
export const addDays = (date: Date, days: number) => {
  const moved = new Date(date)
  moved.setDate(moved.getDate() + days)
  return moved
}

export const daysBetween = (from: Date, to: Date) =>
  Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / DAY_MS)

export const isSameDay = (a: Date, b: Date) => startOfDay(a).getTime() === startOfDay(b).getTime()

export const minutesBetween = (from: Date, to: Date) =>
  Math.round((to.getTime() - from.getTime()) / MINUTE_MS)

/** `125` → `2h 05m` */
export const formatHoursMinutes = (minutes: number) =>
  `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`

/** `84` → `1h 24m`, `60` → `1h`, `12` → `12m`: only the parts a short line needs. */
export const formatShortDuration = (minutes: number) => {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest}m`
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`
}

const pad = (value: number) => String(value).padStart(2, '0')

/** `YYYY-MM-DD` in the device's time zone, for date inputs and check-in days. */
export const toDateKey = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

/** `HH:mm` in the device's time zone, for time inputs. */
export const toTimeKey = (date: Date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`

/** Reads a date input and a time input as one local time; null when either is empty. */
export const fromDateAndTime = (dateKey: string, timeKey: string) => {
  if (!dateKey || !timeKey) return null
  const date = new Date(`${dateKey}T${timeKey}`)
  return Number.isNaN(date.getTime()) ? null : date
}

/** Times and dates as the phone shows them, in its own language and time zone. */
export const formatTime = (date: Date) =>
  date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

export const formatDay = (date: Date) =>
  date.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })

export const formatShortDay = (date: Date) => date.toLocaleDateString([], { weekday: 'narrow' })
