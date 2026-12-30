import { describe, expect, it } from 'vitest'
import { isEveningFree } from './calendar-evening.entity'
import type { CalendarEvent } from './calendar-event.entity'

const like = (change: Partial<CalendarEvent>): CalendarEvent => ({
  id: 'plan',
  title: 'plan',
  badgeId: 'us',
  isAllDay: false,
  dayPeriod: null,
  startsAt: new Date(2026, 7, 12, 19),
  endsAt: null,
  recurrence: null,
  recursUntil: null,
  skippedDates: [],
  location: null,
  notes: null,
  link: null,
  createdBy: null,
  createdAt: new Date(2026, 7, 1),
  ...change,
})
const at = (day: number, hour: number, minutes = 0) => new Date(2026, 7, day, hour, minutes)

const day = at(12, 0)

describe('isEveningFree', () => {
  it.each<[string, boolean, Partial<CalendarEvent>]>([
    ['lunch', true, { startsAt: at(12, 12), endsAt: at(12, 14) }],
    ['ends at 7pm', true, { startsAt: at(12, 17), endsAt: at(12, 19) }],
    ['runs past 7pm', false, { startsAt: at(12, 17), endsAt: at(12, 19, 15) }],
    ['starts at 11pm', false, { startsAt: at(12, 23) }],
    ['6pm with no end, over by 7', true, { startsAt: at(12, 18) }],
    ['6:30pm with no end', false, { startsAt: at(12, 18, 30) }],
    ['ends at 2am that morning', true, { startsAt: at(11, 21), endsAt: at(12, 2) }],
    ['the day before', true, { startsAt: at(11, 19), endsAt: at(11, 22) }],
    ['some time in the morning', true, { dayPeriod: 'am', startsAt: at(12, 0) }],
    ['some time in the afternoon', false, { dayPeriod: 'pm', startsAt: at(12, 0) }],
    ['all day', false, { isAllDay: true, startsAt: at(12, 0), endsAt: at(12, 0) }],
    ['the middle of a trip', false, { isAllDay: true, startsAt: at(11, 0), endsAt: at(13, 0) }],
    ['a weekly evening', false, { startsAt: at(5, 20), recurrence: 'weekly' }],
    [
      'a weekly evening, not this week',
      true,
      { startsAt: at(5, 20), recurrence: 'weekly', skippedDates: ['2026-08-12'] },
    ],
  ])('%s: %s', (_, isFree, change) => {
    expect(isEveningFree(day, [like(change)])).toBe(isFree)
  })
})
