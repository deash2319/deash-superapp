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
