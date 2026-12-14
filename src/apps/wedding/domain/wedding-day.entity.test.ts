import { describe, expect, it } from 'vitest'
import {
  addDaysToKey,
  daysBetween,
  formatLongDate,
  formatShortDate,
  fromDateKey,
  isDateKey,
  toDateKey,
} from './wedding-day.entity'

describe('wedding days', () => {
  it('writes and reads a local day', () => {
    expect(toDateKey(new Date(2030, 0, 5, 23, 30))).toBe('2030-01-05')
    expect(fromDateKey('2030-01-05')).toEqual(new Date(2030, 0, 5))
  })

  it('accepts only real days', () => {
    expect(isDateKey('2030-02-28')).toBe(true)
    expect(isDateKey('2030-02-30')).toBe(false)
    expect(isDateKey('30-02-2030')).toBe(false)
  })

  it('adds days across months and counts the days between', () => {
    expect(addDaysToKey('2030-01-30', 3)).toBe('2030-02-02')
    expect(daysBetween('2030-01-30', '2030-02-02')).toBe(3)
    expect(daysBetween('2030-02-02', '2030-01-30')).toBe(-3)
  })

  it('formats long and short dates', () => {
    expect(formatLongDate('2030-06-01')).toBe('1 June 2030')
    expect(formatShortDate('2030-06-01')).toBe('1 Jun')
  })
})
