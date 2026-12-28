import { describe, expect, it } from 'vitest'
import {
  compactTime,
  dayHeading,
  recurrenceLabel,
  shortDay,
  timeLabel,
  typedHour,
} from './calendar-label.entity'

const at = (day: number, hour = 0, minute = 0) => new Date(2026, 7, day, hour, minute)

describe('compactTime', () => {
  it('writes whole hours without minutes', () => {
    expect(compactTime(at(10, 9))).toBe('9am')
    expect(compactTime(at(10, 21, 30))).toBe('9:30pm')
    expect(compactTime(at(10, 0))).toBe('12am')
    expect(compactTime(at(10, 12, 5))).toBe('12:05pm')
  })
})

describe('typedHour', () => {
  it('shows the hour as it was typed', () => {
    expect(typedHour(7, 0)).toBe('7')
    expect(typedHour(19, 30)).toBe('7:30')
    expect(typedHour(0, 0)).toBe('12')
  })
})

describe('timeLabel', () => {
  const base = { isAllDay: false, dayPeriod: null, startsAt: at(10, 9), endsAt: null }

  it('covers all day, half days, ranges and single times', () => {
    expect(timeLabel({ ...base, isAllDay: true })).toBe('all day')
    expect(timeLabel({ ...base, dayPeriod: 'pm' })).toBe('pm')
    expect(timeLabel({ ...base, endsAt: at(10, 11) })).toBe('9am–11am')
    expect(timeLabel(base)).toBe('9am')
  })
})

describe('dayHeading and shortDay', () => {
  const today = at(10, 15)

  it('names today and tomorrow', () => {
    expect(dayHeading(at(10), today)).toBe('Today')
    expect(dayHeading(at(11, 8), today)).toBe('Tomorrow')
    expect(shortDay(at(11), today)).toBe('Tomorrow')
  })

  it('uses the weekday further out', () => {
    expect(dayHeading(at(14), today)).toBe('Friday, Aug 14')
    expect(shortDay(at(14), today)).toBe('Fri')
  })
})

describe('recurrenceLabel', () => {
  it('is empty for a one-off and names the end of a repeat', () => {
    expect(recurrenceLabel({ recurrence: null, recursUntil: null })).toBe('')
    expect(recurrenceLabel({ recurrence: 'weekly', recursUntil: null })).toBe('Repeats weekly')
    expect(recurrenceLabel({ recurrence: 'daily', recursUntil: new Date(2026, 11, 31) })).toBe(
      'Repeats daily, until Dec 31, 2026',
    )
  })
})
