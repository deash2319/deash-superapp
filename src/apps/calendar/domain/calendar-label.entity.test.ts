import { describe, expect, it } from 'vitest'
import {
  compactTime,
  dayHeading,
  listedTimeLabel,
  recurrenceLabel,
  shortDay,
  timeLabel,
  typedHour,
  weekdayDate,
  whenLabel,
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

describe('listedTimeLabel', () => {
  const base = { isAllDay: false, dayPeriod: null, startsAt: at(10, 22) }

  it('is the usual time on the day it starts', () => {
    const event = { ...base, endsAt: at(11, 10) }
    expect(listedTimeLabel({ event, isCarriedOver: false }, at(10))).toBe('10pm–10am')
  })

  it('says until when on a later day, naming the day while it is not over yet', () => {
    const event = { ...base, endsAt: at(12, 10) }
    expect(listedTimeLabel({ event, isCarriedOver: true }, at(12))).toBe('until 10am')
    expect(listedTimeLabel({ event, isCarriedOver: true }, at(11))).toBe('until Wed 10am')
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

describe('weekdayDate', () => {
  it('names a day with its weekday', () => {
    expect(weekdayDate(at(24))).toBe('Mon, Aug 24')
  })
})

describe('whenLabel', () => {
  const now = at(10, 12)
  const base = {
    isAllDay: false,
    dayPeriod: null,
    startsAt: at(12, 19),
    endsAt: at(12, 21),
    recurrence: null,
  }

  it('gives a one-off its own day and time', () => {
    expect(whenLabel(base, at(12), now)).toBe('Wednesday, Aug 12, 7pm–9pm')
  })

  it('gives a repeat the day that was tapped, timed or all day', () => {
    expect(whenLabel({ ...base, recurrence: 'weekly' }, at(26), now)).toBe(
      'Wednesday, Aug 26, 7pm–9pm',
    )
    const birthday = { ...base, isAllDay: true, startsAt: at(12), endsAt: at(12) }
    expect(whenLabel({ ...birthday, recurrence: 'weekly' }, at(26), now)).toBe(
      'Wednesday, Aug 26, all day',
    )
  })

  it('shows the whole range of a trip, moved along when the trip repeats', () => {
    const trip = { ...base, isAllDay: true, startsAt: at(12), endsAt: at(14) }
    expect(whenLabel(trip, at(13), now)).toBe('Aug 12 – Aug 14, all day')
    expect(whenLabel({ ...trip, recurrence: 'weekly' }, at(19), now)).toBe(
      'Aug 19 – Aug 21, all day',
    )
  })
})
