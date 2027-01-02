import { describe, expect, it } from 'vitest'
import {
  clockLabel,
  hoursLines,
  hoursSchema,
  openState,
  placeClock,
  toMinutes,
  type Hours,
} from './pins-hours.entity'

const DAY = [{ open: '10:30', close: '17:00' }]
const LATE: Hours = { fri: [{ open: '18:00', close: '02:00' }], sat: [], sun: DAY }

describe('openState', () => {
  it('follows the hours of the day', () => {
    expect(openState({ mon: DAY }, { weekday: 'mon', minutes: toMinutes('10:30') })).toBe('open')
    expect(openState({ mon: DAY }, { weekday: 'mon', minutes: toMinutes('17:00') })).toBe('closed')
  })

  it('stays open past midnight, into a day that is closed', () => {
    expect(openState(LATE, { weekday: 'fri', minutes: toMinutes('23:30') })).toBe('open')
    expect(openState(LATE, { weekday: 'sat', minutes: toMinutes('01:00') })).toBe('open')
    expect(openState(LATE, { weekday: 'sat', minutes: toMinutes('02:00') })).toBe('closed')
  })

  it('never calls a place closed without knowing', () => {
    expect(openState(null, { weekday: 'mon', minutes: 600 })).toBe('unknown')
    expect(openState(LATE, { weekday: 'tue', minutes: 600 })).toBe('unknown')
    expect(openState({ tue: [] }, { weekday: 'tue', minutes: 600 })).toBe('closed')
  })

  it('goes round the week from Sunday to Monday', () => {
    const hours: Hours = { sun: [{ open: '20:00', close: '01:00' }], mon: [] }
    expect(openState(hours, { weekday: 'mon', minutes: 30 })).toBe('open')
  })

  it('reads the same time twice as all day', () => {
    const hours: Hours = { mon: [{ open: '00:00', close: '00:00' }] }
    expect(openState(hours, { weekday: 'mon', minutes: 1439 })).toBe('open')
  })
})

it('reads the day and time off a wall clock', () => {
  expect(placeClock('2027-01-02T21:08:00')).toEqual({ weekday: 'sat', minutes: 1268 })
  expect(placeClock('2027-01-04T00:00:00')).toEqual({ weekday: 'mon', minutes: 0 })
})

it('writes times as we say them', () => {
  expect(['10:30', '17:00', '12:00', '00:00', '00:15'].map(clockLabel)).toEqual([
    '10:30am',
    '5pm',
    '12pm',
    'midnight',
    '12:15am',
  ])
})

it('puts days that are alike together', () => {
  const hours: Hours = { mon: DAY, tue: [], wed: DAY, thu: DAY, fri: DAY }
  expect(hoursLines(hours)).toEqual([
    { days: 'Mon', times: '10:30am–5pm' },
    { days: 'Tue', times: 'Closed' },
    { days: 'Wed–Fri', times: '10:30am–5pm' },
  ])
  expect(hoursLines({ mon: DAY, wed: DAY })).toHaveLength(2)
  expect(hoursLines(null)).toEqual([])
  const all = Object.fromEntries(
    ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((day) => [
      day,
      [{ open: '00:00', close: '00:00' }],
    ]),
  )
  expect(hoursLines(all)).toEqual([{ days: 'Every day', times: 'All day' }])
})

it('refuses hours that are not times', () => {
  expect(hoursSchema.safeParse({ mon: [{ open: '9am', close: '17:00' }] }).success).toBe(false)
  expect(hoursSchema.safeParse({ monday: DAY }).success).toBe(false)
  expect(hoursSchema.safeParse(LATE).success).toBe(true)
})
