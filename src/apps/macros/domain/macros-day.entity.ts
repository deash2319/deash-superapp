/** A calendar day in the phone's time zone, as `YYYY-MM-DD`, so entries group by local day. */
export type DateKey = string

const pad = (value: number) => String(value).padStart(2, '0')

export const isDateKey = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value)

export const toDateKey = (date: Date): DateKey =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

/** Local midnight of the day. */
export const fromDateKey = (key: DateKey) => {
  const [year = 0, month = 1, day = 1] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export const addDaysToKey = (key: DateKey, days: number): DateKey => {
  const date = fromDateKey(key)
  date.setDate(date.getDate() + days)
  return toDateKey(date)
}

/** The keys of the seven days ending on `lastKey`, oldest first. */
export const weekEndingOn = (lastKey: DateKey): DateKey[] =>
  Array.from({ length: 7 }, (_, index) => addDaysToKey(lastKey, index - 6))

const WEEKDAY = new Intl.DateTimeFormat('en-SG', { weekday: 'short' })
const DAY = new Intl.DateTimeFormat('en-SG', { weekday: 'short', day: 'numeric', month: 'short' })

/** "Mon" for chart labels. */
export const formatWeekday = (key: DateKey) => WEEKDAY.format(fromDateKey(key))

/** "Today", "Yesterday", or "Mon, 8 Dec". */
export const formatDayTitle = (key: DateKey, todayKey: DateKey) => {
  if (key === todayKey) return 'Today'
  if (key === addDaysToKey(todayKey, -1)) return 'Yesterday'
  return DAY.format(fromDateKey(key))
}
