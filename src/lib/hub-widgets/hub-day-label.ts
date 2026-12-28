const inUtc = (key: string) => new Date(`${key}T00:00:00Z`)

/** "Mon 22 Dec", from a `YYYY-MM-DD` day. */
export const shortDay = (key: string) =>
  inUtc(key).toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })

/** "Mon", from a `YYYY-MM-DD` day. */
export const weekday = (key: string) =>
  inUtc(key).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'short' })

/** The `YYYY-MM-DD` day `days` after another. */
export const shiftDay = (key: string, days: number) => {
  const date = inUtc(key)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/** The seven days ending on `last`, oldest first. */
export const weekEnding = (last: string) =>
  Array.from({ length: 7 }, (_, index) => shiftDay(last, index - 6))
