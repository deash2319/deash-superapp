import { describe, expect, it } from 'vitest'
import type { Badge } from './calendar-badge.entity'
import type { CalendarEvent } from './calendar-event.entity'
import { countdownChoices, nextDayOf, nextPlan, planCounts } from './calendar-upcoming.entity'

const SG = 'Asia/Singapore'
const badges: Badge[] = [{ id: 'us', memberId: null, name: 'us', colour: '#ffdda2', position: 0 }]
/** An instant from what a clock in Singapore shows. */
const sg = (wall: string) => new Date(`${wall}:00+08:00`)

const event = (title: string, startsAt: string, more: Partial<CalendarEvent> = {}) =>
  ({
    id: title,
    title,
    badgeId: 'us',
    isAllDay: false,
    dayPeriod: null,
    startsAt: sg(startsAt),
    endsAt: null,
    recurrence: null,
    recursUntil: null,
    skippedDates: [],
    location: null,
    notes: null,
    link: null,
    createdBy: null,
    createdAt: sg('2026-12-01T00:00'),
    ...more,
  }) satisfies CalendarEvent

const now = sg('2026-12-28T15:00')
const TODAY = '2026-12-28'

describe('nextPlan', () => {
  const next = (events: CalendarEvent[]) => nextPlan(events, badges, now, SG)

  it('skips what already started today and takes the soonest after it', () => {
    const events = [
      event('late show', '2026-12-28T21:00'),
      event('dinner', '2026-12-28T19:00'),
      event('lunch', '2026-12-28T12:00'),
    ]
    expect(next(events)).toMatchObject({ title: 'dinner', day: TODAY, time: '7pm', badge: 'us' })
  })

  it('goes by the clock where the person is, not the server’s', () => {
    // 7:30am in Singapore on the 29th is still the 28th in UTC.
    expect(next([event('breakfast', '2026-12-29T07:30')])).toMatchObject({ day: '2026-12-29' })
  })

  it('finds the next day of a repeat, and an all-day plan from tomorrow', () => {
    const gym = event('gym', '2026-12-07T10:00', { recurrence: 'weekly' })
    expect(next([gym])).toMatchObject({ title: 'gym', day: '2027-01-04' })
    const holiday = event('holiday', '2026-12-28T00:00', {
      isAllDay: true,
      endsAt: sg('2026-12-30T00:00'),
    })
    expect(next([holiday])).toMatchObject({ title: 'holiday', day: '2026-12-29' })
  })

  it('passes over what is still running from the day before', () => {
    // Started at 10pm yesterday, so its start time is later than the clock now.
    const stay = event('stay', '2026-12-27T22:00', { endsAt: sg('2026-12-29T10:00') })
    expect(next([stay])).toBeNull()
    expect(next([stay, event('brunch', '2026-12-29T11:00')])).toMatchObject({ title: 'brunch' })
  })

  it('is nothing on an empty calendar', () => {
    expect(next([])).toBeNull()
  })
})

describe('planCounts', () => {
  it('counts each coming day, today first', () => {
    const events = [
      event('a', '2026-12-29T10:00'),
      event('b', '2026-12-29T12:00'),
      event('every day', '2026-12-30T08:00', { recurrence: 'daily' }),
    ]
    expect(planCounts(events, TODAY, 4, SG)).toEqual([
      { day: '2026-12-28', count: 0 },
      { day: '2026-12-29', count: 2 },
      { day: '2026-12-30', count: 1 },
      { day: '2026-12-31', count: 1 },
    ])
  })
})

it('counts a night on the morning it still runs, as the month does', () => {
  const nights = { recurrence: 'daily' as const, endsAt: sg('2026-12-30T10:00') }
  const late = { endsAt: sg('2026-12-30T02:00') }
  const events = [
    event('shift', '2026-12-29T22:00', nights),
    event('party', '2026-12-29T21:00', late),
  ]
  expect(planCounts(events, TODAY, 3, SG).map(({ count }) => count)).toEqual([0, 2, 2])
})

describe('nextDayOf', () => {
  it('counts a night from the day it starts, not the morning it runs into', () => {
    const night = { endsAt: sg('2026-12-28T10:00') }
    expect(nextDayOf(event('party', '2026-12-27T22:00', night), TODAY, SG)).toBeNull()
    const weekly = { ...night, recurrence: 'weekly' as const }
    expect(nextDayOf(event('shift', '2026-12-27T22:00', weekly), TODAY, SG)).toBe('2027-01-03')
  })

  it('is the day itself, today during a trip, and null once it is over', () => {
    expect(nextDayOf(event('trip', '2027-03-01T09:00'), TODAY, SG)).toBe('2027-03-01')
    const trip = { isAllDay: true, endsAt: sg('2026-12-29T00:00') }
    expect(nextDayOf(event('trip', '2026-12-26T00:00', trip), TODAY, SG)).toBe(TODAY)
    expect(nextDayOf(event('party', '2026-12-27T20:00'), TODAY, SG)).toBeNull()
  })

  it('is a repeat’s next day that was not taken out', () => {
    const birthday = event('birthday', '2020-02-29T00:00', { isAllDay: true, recurrence: 'yearly' })
    expect(nextDayOf(birthday, TODAY, SG)).toBe('2028-02-29')
    const class1 = event('class', '2026-12-01T18:00', {
      recurrence: 'weekly',
      skippedDates: ['2026-12-29'],
    })
    expect(nextDayOf(class1, TODAY, SG)).toBe('2027-01-05')
  })

  it('is null for a repeat that has ended', () => {
    const ended = { recurrence: 'daily' as const, recursUntil: sg('2026-12-20T00:00') }
    expect(nextDayOf(event('course', '2026-12-01T18:00', ended), TODAY, SG)).toBeNull()
  })
})

describe('countdownChoices', () => {
  it('lists what is still to come, soonest first, with the days to go', () => {
    const events = [
      event('wedding', '2027-11-27T10:00'),
      event('over', '2026-12-01T10:00'),
      event('trip', '2027-01-06T10:00'),
    ]
    expect(countdownChoices(events, TODAY, SG)).toEqual([
      { id: 'trip', title: 'trip', day: '2027-01-06', days: 9 },
      { id: 'wedding', title: 'wedding', day: '2027-11-27', days: 334 },
    ])
  })
})
