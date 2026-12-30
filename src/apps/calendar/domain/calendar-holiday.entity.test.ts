import { expect, it } from 'vitest'
import { HOLIDAYS_UNTIL, holidayOn } from './calendar-holiday.entity'

it('names a public holiday, the Monday in lieu too', () => {
  expect(holidayOn(new Date(2027, 0, 1, 15))).toBe('New Year’s Day')
  expect(holidayOn(new Date(2027, 1, 7))).toBe('Chinese New Year')
  expect(holidayOn(new Date(2027, 1, 8))).toBe('Chinese New Year, in lieu')
  expect(holidayOn(new Date(2027, 0, 2))).toBeNull()
})

it('has every holiday of the last year it says it covers', () => {
  const year = Number(HOLIDAYS_UNTIL.slice(-4))
  const days = Array.from({ length: 366 }, (_, index) => new Date(year, 0, index + 1)).filter(
    (day) => day.getFullYear() === year && holidayOn(day),
  )
  // Eleven a year, and one more for each that falls on a Sunday.
  const sundays = days.filter((day) => day.getDay() === 0).length
  expect(days).toHaveLength(11 + sundays)
})
