const pad = (value: number) => String(value).padStart(2, '0')

/** YYYY-MM-DD in local time, the format dates are stored in. */
export const toDayKey = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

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
