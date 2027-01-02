import { describe, expect, it } from 'vitest'
import { addDaysToKey, formatDay, isDateKey, monthOf, toDateKey, yearOf } from './nook-day.entity'

describe('days', () => {
  it('knows a real day from a wrong one', () => {
    expect(isDateKey('2027-02-28')).toBe(true)
    expect(isDateKey('2027-02-30')).toBe(false)
    expect(isDateKey('2027-13-01')).toBe(false)
    expect(isDateKey('28/02/2027')).toBe(false)
  })

  it('takes the day from the phone’s own clock', () => {
    expect(toDateKey(new Date(2027, 0, 2, 23, 59))).toBe('2027-01-02')
  })

  it('moves across months and years', () => {
    expect(addDaysToKey('2027-01-01', -1)).toBe('2026-12-31')
    expect(addDaysToKey('2028-02-28', 1)).toBe('2028-02-29')
  })

  it('reads the year and month', () => {
    expect(yearOf('2027-03-09')).toBe(2027)
    expect(monthOf('2027-03-09')).toBe(2)
  })

  it('writes days as "Dec 28", with the year only when it is another one', () => {
    expect(formatDay('2027-12-28', '2027-12-30')).toBe('Dec 28')
    expect(formatDay('2026-12-28', '2027-01-02')).toBe('Dec 28, 2026')
  })
})
