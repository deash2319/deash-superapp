import { addDays, daysFrom, mondayOf, type DayKey } from './health-day.entity'

/** The dates a chart covers: whole weeks up to this one, or picked dates. */
export type HealthRange = { weeks: 4 | 12 } | { from: DayKey; to: DayKey }

/** Longest picked range, so one mistyped year can't draw a thousand rows. */
const MAX_WEEKS = 104

/** Every day of a range, always from a Monday to a Sunday, never past this week. */
export const rangeDays = (range: HealthRange, today: DayKey): DayKey[] => {
  const sunday = addDays(mondayOf(today), 6)
  if ('weeks' in range) return daysFrom(addDays(mondayOf(today), -7 * (range.weeks - 1)), sunday)
  const [from, to] = range.from <= range.to ? [range.from, range.to] : [range.to, range.from]
  const end = addDays(mondayOf(to < sunday ? to : sunday), 6)
  const start = mondayOf(from < end ? from : end)
  const earliest = addDays(end, 1 - 7 * MAX_WEEKS)
  return daysFrom(start > earliest ? start : earliest, end)
}

/** Days split into weeks. */
export const inWeeks = (days: readonly DayKey[]) =>
  Array.from({ length: Math.ceil(days.length / 7) }, (_, week) =>
    days.slice(week * 7, week * 7 + 7),
  )
