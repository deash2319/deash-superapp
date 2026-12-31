import { expect, it } from 'vitest'
import {
  addDays,
  daysBetween,
  daysFrom,
  dayWithWeekday,
  mondayOf,
  shortDay,
  toDayKey,
  weekdayOf,
  weekOf,
} from './health-day.entity'

it('counts days across months, years and leap days', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  expect(addDays('2028-03-01', -1)).toBe('2028-02-29')
  expect(daysBetween('2026-12-28', '2027-01-03')).toBe(6)
  expect(daysFrom('2026-12-30', '2027-01-01')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01'])
  expect(daysFrom('2026-12-30', '2026-12-29')).toEqual([])
})

it('starts weeks on Monday', () => {
  expect(weekdayOf('2026-12-28')).toBe(0)
  expect(mondayOf('2027-01-03')).toBe('2026-12-28')
  expect(weekOf('2026-12-30')).toHaveLength(7)
})

it('reads a time on the local day, and writes days in words', () => {
  expect(toDayKey(new Date(2026, 11, 30, 0, 30))).toBe('2026-12-30')
  expect(shortDay('2026-12-30')).toBe('30 Dec')
  expect(dayWithWeekday('2026-12-30')).toBe('Wed 30 Dec')
})
