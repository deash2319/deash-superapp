import { addDaysToKey, type DateKey } from './nook-day.entity'

/** A day one person read. */
export type ReadingDay = { ownerId: string; readOn: DateKey }

/**
 * Days read in a row, up to today. A day not read yet today does not break it: it is still being
 * lived, so the count holds from yesterday until midnight.
 */
export const streakOn = (days: Iterable<DateKey>, today: DateKey) => {
  const read = new Set(days)
  let day = read.has(today) ? today : addDaysToKey(today, -1)
  let count = 0
  while (read.has(day)) {
    count += 1
    day = addDaysToKey(day, -1)
  }
  return count
}

/** "You've read 6 days in a row." Nothing to say at 0. */
export const streakLabel = (streak: number) => {
  if (streak === 0) return null
  return streak === 1 ? 'Day 1 of a new streak.' : `You've read ${streak} days in a row.`
}
