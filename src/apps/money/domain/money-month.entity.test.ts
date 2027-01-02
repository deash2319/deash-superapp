import { describe, expect, it } from 'vitest'
import {
  dayHeading,
  dayLabel,
  dayOrToday,
  fromDayKey,
  fromLocalDateTime,
  isDayKey,
  monthLabel,
  monthOf,
  monthOfDay,
  monthsBetween,
  shiftMonth,
  toDayKey,
  toLocalDateTime,
} from './money-month.entity'

const today = new Date(2026, 11, 12)

describe('day and month keys', () => {
  it('round-trips a day key in local time', () => {
    expect(toDayKey(new Date(2026, 10, 3, 23, 59))).toBe('2026-11-03')
    expect(toDayKey(fromDayKey('2026-11-03'))).toBe('2026-11-03')
  })

  it('finds the month of a date and of a day key', () => {
    expect(monthOf(today)).toBe('2026-12')
    expect(monthOfDay('2026-11-30')).toBe('2026-11')
  })

  it('only accepts real days', () => {
    expect(isDayKey('2026-02-28')).toBe(true)
    expect(isDayKey('2026-02-30')).toBe(false)
    expect(isDayKey('03/11/2026')).toBe(false)
  })
})

describe('shiftMonth', () => {
  it('moves across year ends both ways', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
    expect(shiftMonth('2026-11', 0)).toBe('2026-11')
  })
})

describe('labels', () => {
  it('names this year’s months alone and adds the year otherwise', () => {
    expect(monthLabel('2026-11', today)).toBe('November')
    expect(monthLabel('2025-11', today)).toBe('November 2025')
  })

  it('names a day short', () => {
    expect(dayLabel('2026-11-03')).toBe('3 Nov')
  })
})

describe('monthsBetween', () => {
  it('counts whole months ahead and never goes below zero', () => {
    expect(monthsBetween('2026-12', '2027-11')).toBe(11)
    expect(monthsBetween('2026-12', '2026-12')).toBe(0)
    expect(monthsBetween('2027-01', '2026-12')).toBe(0)
  })
})

describe('local date and time', () => {
  it('round-trips the wall-clock time, whatever the time zone', () => {
    const late = new Date(2026, 11, 31, 23, 5, 9)
    expect(toLocalDateTime(late)).toBe('2026-12-31T23:05:09')
    const back = fromLocalDateTime('2026-12-31T23:05:09')
    expect(back?.getFullYear()).toBe(2026)
    expect(back?.getMonth()).toBe(11)
    expect(back?.getDate()).toBe(31)
    expect(back?.getHours()).toBe(23)
    expect(back?.getMinutes()).toBe(5)
    expect(back?.getSeconds()).toBe(9)
  })

  it('refuses text that is not a real local time', () => {
    expect(fromLocalDateTime('2026-02-30T10:00:00')).toBeNull()
    expect(fromLocalDateTime('2026-12-31T24:00:00')).toBeNull()
    expect(fromLocalDateTime('2026-12-31T10:00:00Z')).toBeNull()
    expect(fromLocalDateTime('yesterday')).toBeNull()
  })
})

describe('dayOrToday', () => {
  it('says today, another day, or that none is picked', () => {
    const today = new Date(2026, 11, 20, 12)
    expect(dayOrToday('2026-12-20', today)).toBe('Today')
    expect(dayOrToday('2026-12-02', today)).toBe('2 Dec')
    expect(dayOrToday('', today)).toBe('Pick a day')
  })
})

describe('dayHeading', () => {
  it('names the day, and says when it is today', () => {
    const today = new Date(2027, 0, 2, 9)
    expect(dayHeading('2027-01-02', today)).toBe('Today, 2 Jan')
    expect(dayHeading('2027-01-01', today)).toBe('1 Jan')
  })
})
