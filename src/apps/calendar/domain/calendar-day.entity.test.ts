import { describe, expect, it } from 'vitest'
import {
  addDays,
  dateKey,
  dayFromAddress,
  daysBetween,
  fromDateKey,
  isSameDay,
  monthMatrix,
  shiftMonth,
  startOfDay,
  timeZoneSchema,
} from './calendar-day.entity'

describe('dayFromAddress', () => {
  it('takes a real day and nothing else', () => {
    expect(dayFromAddress('2026-12-30')).toEqual(new Date(2026, 11, 30))
    for (const odd of [undefined, '', 'today', '2026-2-3', '2026-02-31', '2026-12-30T00:00']) {
      expect(dayFromAddress(odd)).toBeNull()
    }
  })
})

describe('calendar days', () => {
  it('starts a day at local midnight', () => {
    expect(startOfDay(new Date(2026, 7, 10, 15, 30))).toEqual(new Date(2026, 7, 10))
  })

  it('adds days across a month end', () => {
    expect(addDays(new Date(2026, 0, 31), 1)).toEqual(new Date(2026, 1, 1))
  })

  it('compares and counts by calendar date', () => {
    expect(isSameDay(new Date(2026, 7, 10, 1), new Date(2026, 7, 10, 23))).toBe(true)
    expect(daysBetween(new Date(2026, 7, 10, 23), new Date(2026, 7, 11, 1))).toBe(1)
  })

  it('writes and reads a local date key', () => {
    expect(dateKey(new Date(2026, 2, 5, 23, 59))).toBe('2026-03-05')
    expect(fromDateKey('2026-03-05', '07:30')).toEqual(new Date(2026, 2, 5, 7, 30))
  })

  it('builds a six-week month grid starting on Monday', () => {
    // 1 December 2026 is a Tuesday, so the grid opens on Monday 30 November.
    const weeks = monthMatrix(2026, 11)
    expect(weeks).toHaveLength(6)
    expect(weeks.every((week) => week.length === 7)).toBe(true)
    expect(weeks[0]?.[0]).toEqual(new Date(2026, 10, 30))
    expect(weeks[0]?.[1]).toEqual(new Date(2026, 11, 1))
  })

  it('moves between months across the year', () => {
    expect(shiftMonth({ year: 2026, month: 0 }, -1)).toEqual({ year: 2025, month: 11 })
    expect(shiftMonth({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 })
  })
})

describe('the phone time zone', () => {
  it('accepts real zone names', () => {
    expect(timeZoneSchema.safeParse('Asia/Singapore').success).toBe(true)
    expect(timeZoneSchema.safeParse('UTC').success).toBe(true)
  })

  it('refuses anything else', () => {
    expect(timeZoneSchema.safeParse('Mars/Olympus').success).toBe(false)
    expect(timeZoneSchema.safeParse('').success).toBe(false)
    expect(timeZoneSchema.safeParse(8).success).toBe(false)
  })
})
