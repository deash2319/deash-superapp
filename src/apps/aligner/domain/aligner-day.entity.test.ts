import { describe, expect, it } from 'vitest'
import {
  addDays,
  daysBetween,
  formatHoursMinutes,
  isSameDay,
  minutesBetween,
  startOfDay,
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
})
