import { describe, expect, it } from 'vitest'
import type { CalendarEvent } from './calendar-event.entity'
import {
  daysUntil,
  fallsOnDayKey,
  occursOnDayKey,
  shiftDayKey,
  startsListedOn,
  zonedClock,
} from './calendar-zoned-day.entity'

const SG = 'Asia/Singapore'

const event = (overrides: Partial<CalendarEvent> = {}): CalendarEvent => ({
  id: 'e1',
  title: 'dinner',
  badgeId: 'us',
  isAllDay: false,
  dayPeriod: null,
  // 7pm on Tue 16 Dec in Singapore.
  startsAt: new Date('2026-12-16T11:00:00Z'),
  endsAt: null,
  recurrence: null,
  recursUntil: null,
  skippedDates: [],
  location: null,
  notes: null,
  link: null,
  createdBy: null,
  createdAt: new Date('2026-12-01T00:00:00Z'),
  ...overrides,
})

// Singapore midnight is 16:00 UTC the day before.
const sgMidnight = (key: string) => new Date(`${shiftDayKey(key, -1)}T16:00:00Z`)

describe('zonedClock', () => {
  it('reads the day and time on the given clock, not UTC', () => {
    expect(zonedClock(new Date('2026-12-14T23:30:00Z'), SG)).toEqual({
      day: '2026-12-15',
      hour: 7,
      minute: 30,
    })
  })
})

describe('shiftDayKey', () => {
  it('moves across months and years', () => {
    expect(shiftDayKey('2026-12-31', 1)).toBe('2027-01-01')
    expect(shiftDayKey('2026-03-01', -1)).toBe('2026-02-28')
  })
})

it('counts whole days between two days, across a year', () => {
  expect(daysUntil('2026-12-31', '2027-01-01')).toBe(1)
  expect(daysUntil('2026-12-28', '2026-12-28')).toBe(0)
})

describe('occursOnDayKey', () => {
  it('places a timed event on its Singapore day', () => {
    // 1am on the 17th in Singapore is still the 16th in UTC.
    const late = event({ startsAt: new Date('2026-12-16T17:00:00Z') })
    expect(occursOnDayKey(late, '2026-12-17', SG)).toBe(true)
    expect(occursOnDayKey(late, '2026-12-16', SG)).toBe(false)
  })

  it('covers every day of an all-day event', () => {
    const trip = event({
      isAllDay: true,
      startsAt: sgMidnight('2026-09-03'),
      endsAt: sgMidnight('2026-09-07'),
    })
    expect(occursOnDayKey(trip, '2026-09-02', SG)).toBe(false)
    expect(occursOnDayKey(trip, '2026-09-05', SG)).toBe(true)
    expect(occursOnDayKey(trip, '2026-09-07', SG)).toBe(true)
    expect(occursOnDayKey(trip, '2026-09-08', SG)).toBe(false)
  })

  it('repeats weekly on the same weekday, until its last day, minus skipped days', () => {
    const weekly = event({
      recurrence: 'weekly',
      recursUntil: sgMidnight('2026-12-30'),
      skippedDates: ['2026-12-23'],
    })
    expect(occursOnDayKey(weekly, '2026-12-09', SG)).toBe(false)
    expect(occursOnDayKey(weekly, '2026-12-16', SG)).toBe(true)
    expect(occursOnDayKey(weekly, '2026-12-17', SG)).toBe(false)
    expect(occursOnDayKey(weekly, '2026-12-23', SG)).toBe(false)
    expect(occursOnDayKey(weekly, '2026-12-30', SG)).toBe(true)
    expect(occursOnDayKey(weekly, '2027-01-06', SG)).toBe(false)
  })

  it.each([
    ['daily', '2026-12-20', true],
    ['monthly', '2027-01-16', true],
    ['monthly', '2027-01-17', false],
    ['yearly', '2027-12-16', true],
    ['yearly', '2027-11-16', false],
  ] as const)('repeats %s', (recurrence, key, expected) => {
    expect(occursOnDayKey(event({ recurrence }), key, SG)).toBe(expected)
  })
})

// The full table of cases, held against the screens, is in calendar-day-events.entity.test.ts.
describe('a night that runs into the morning', () => {
  // 10pm on the 16th to 10am on the 17th in Singapore; in London it is 2pm to 2am.
  const party = event({
    startsAt: new Date('2026-12-16T14:00:00Z'),
    endsAt: new Date('2026-12-17T02:00:00Z'),
  })

  it('goes by the person’s clock, not the server’s', () => {
    expect(occursOnDayKey(party, '2026-12-17', SG)).toBe(true)
    expect(occursOnDayKey(party, '2026-12-17', 'Europe/London')).toBe(false)
  })

  it('falls on the evening it starts alone', () => {
    expect(fallsOnDayKey(party, '2026-12-16', SG)).toBe(true)
    expect(fallsOnDayKey(party, '2026-12-17', SG)).toBe(false)
  })

  it('names the evening each listed repeat started', () => {
    const daily = { ...party, recurrence: 'daily' as const }
    expect(startsListedOn(daily, '2026-12-16', SG)).toEqual(['2026-12-16'])
    expect(startsListedOn(daily, '2026-12-18', SG)).toEqual(['2026-12-18', '2026-12-17'])
  })
})
