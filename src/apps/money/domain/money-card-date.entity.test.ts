import { describe, expect, it } from 'vitest'
import {
  addDays,
  clampedDayKey,
  dayKeyOf,
  daysBetween,
  daysInMonth,
  monthKeyOf,
  monthName,
  monthYearLabel,
  partsOf,
  shiftYearMonth,
  shortDayLabel,
} from './money-card-date.entity'

describe('card dates', () => {
  it('writes and reads day keys', () => {
    expect(dayKeyOf(2027, 3, 5)).toBe('2027-03-05')
    expect(partsOf('2027-03-05')).toEqual({ year: 2027, month: 3, day: 5 })
    expect(monthKeyOf(2027, 3)).toBe('2027-03')
  })

  it('knows how long each month is, leap years included', () => {
    expect(daysInMonth(2027, 1)).toBe(31)
    expect(daysInMonth(2027, 2)).toBe(28)
    expect(daysInMonth(2028, 2)).toBe(29)
    expect(daysInMonth(2100, 2)).toBe(28)
    expect(daysInMonth(2000, 2)).toBe(29)
    expect(daysInMonth(2027, 4)).toBe(30)
    expect(daysInMonth(2027, 12)).toBe(31)
  })

  it('moves a day past the end of a short month to its last day', () => {
    expect(clampedDayKey(2027, 2, 31)).toBe('2027-02-28')
    expect(clampedDayKey(2028, 2, 30)).toBe('2028-02-29')
    expect(clampedDayKey(2027, 4, 31)).toBe('2027-04-30')
    expect(clampedDayKey(2027, 5, 31)).toBe('2027-05-31')
    expect(clampedDayKey(2027, 5, 15)).toBe('2027-05-15')
  })

  it('adds days across months, years and leap days', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01')
    expect(addDays('2027-03-01', 59)).toBe('2027-04-29')
  })

  it('shifts months across years both ways', () => {
    expect(shiftYearMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 })
    expect(shiftYearMonth(2027, 1, -1)).toEqual({ year: 2026, month: 12 })
    expect(shiftYearMonth(2027, 6, -18)).toEqual({ year: 2025, month: 12 })
  })

  it('counts days between two keys, with no clock change in the way', () => {
    expect(daysBetween('2027-03-01', '2027-03-31')).toBe(30)
    expect(daysBetween('2027-03-31', '2027-03-01')).toBe(-30)
    expect(daysBetween('2026-12-27', '2027-01-03')).toBe(7)
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2)
  })

  it('names months and days', () => {
    expect(monthName(1)).toBe('January')
    expect(monthName(12)).toBe('December')
    expect(monthName(13)).toBe('')
    expect(monthYearLabel('2028-03')).toBe('March 2028')
    expect(shortDayLabel('2027-03-05', 2027)).toBe('5 Mar')
    expect(shortDayLabel('2027-03-05', 2026)).toBe('5 Mar 2027')
    expect(shortDayLabel('2027-03-05')).toBe('5 Mar 2027')
  })
})
