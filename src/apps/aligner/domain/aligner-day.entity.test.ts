import { describe, expect, it } from 'vitest'
import {
  addDays,
  daysBetween,
  formatDay,
  formatHoursMinutes,
  formatShortDay,
  formatShortDuration,
  formatTime,
  fromDateAndTime,
  isSameDay,
  minutesBetween,
  startOfDay,
  toDateKey,
  toTimeKey,
} from './aligner-day.entity'

describe('day helpers', () => {
  it('finds midnight at the start of a day', () => {
    expect(startOfDay(new Date(2026, 11, 12, 15, 30))).toEqual(new Date(2026, 11, 12))
  })

  it('moves by calendar days, across a month end', () => {
    expect(addDays(new Date(2026, 11, 30, 9), 3)).toEqual(new Date(2027, 0, 2, 9))
  })

  it('counts whole days between two times, ignoring the time of day', () => {
    expect(daysBetween(new Date(2026, 11, 1, 23), new Date(2026, 11, 3, 1))).toBe(2)
  })

  it('knows when two times fall on the same day', () => {
    expect(isSameDay(new Date(2026, 11, 12, 1), new Date(2026, 11, 12, 23))).toBe(true)
    expect(isSameDay(new Date(2026, 11, 12, 23), new Date(2026, 11, 13, 1))).toBe(false)
  })

  it('counts minutes between two times', () => {
    expect(minutesBetween(new Date(2026, 11, 12, 9), new Date(2026, 11, 12, 10, 30))).toBe(90)
  })

  it('formats minutes as hours and minutes', () => {
    expect(formatHoursMinutes(125)).toBe('2h 05m')
    expect(formatHoursMinutes(0)).toBe('0h 00m')
    expect(formatHoursMinutes(22 * 60)).toBe('22h 00m')
  })

  it('writes a short time with only the parts it needs', () => {
    expect([84, 60, 12, 0].map(formatShortDuration)).toEqual(['1h 24m', '1h', '12m', '0m'])
  })

  it('writes and reads the values of date and time inputs', () => {
    const date = new Date(2026, 0, 5, 7, 3)

    expect(toDateKey(date)).toBe('2026-01-05')
    expect(toTimeKey(date)).toBe('07:03')
    expect(fromDateAndTime('2026-01-05', '07:03')).toEqual(date)
    expect(fromDateAndTime('', '07:03')).toBeNull()
  })

  it('shows a time with its hour and minutes', () => {
    expect(formatTime(new Date(2026, 11, 12, 9, 5))).toMatch(/9.05/)
  })

  it('shows a day with its date', () => {
    expect(formatDay(new Date(2026, 11, 12))).toMatch(/12/)
  })

  it('shows a weekday as one short label', () => {
    expect(formatShortDay(new Date(2026, 11, 12)).length).toBeLessThanOrEqual(2)
  })
})
