import { describe, expect, it } from 'vitest'
import type { CalendarEvent } from '../domain/calendar-event.entity'
import {
  pickColumn,
  RESTORE_COLUMNS,
  softDeleteColumns,
  toBadge,
  toBadgeChange,
  toBadgeInsert,
  midnightDayKey,
  toEvent,
  toEventChange,
  toEventInsert,
  zonedDateKey,
  zonedMidnight,
} from './calendar.mappers'

const SG = 'Asia/Singapore'
const LONDON = 'Europe/London'

const eventRow = {
  id: 'e1',
  badge_id: 'b1',
  title: 'dinner',
  is_all_day: false,
  day_period: null,
  starts_at: '2026-08-14T11:00:00+00:00',
  ends_at: '2026-08-14T13:00:00+00:00',
  recurrence: 'weekly',
  recurs_until: '2026-12-31',
  skipped_dates: ['2026-08-21'],
  location: 'home',
  notes: null,
  link: null,
  created_by: 'u1',
  created_at: '2026-08-01T00:00:00+00:00',
}

const event: CalendarEvent = {
  id: 'e1',
  badgeId: 'b1',
  title: 'dinner',
  isAllDay: false,
  dayPeriod: null,
  startsAt: new Date('2026-08-14T11:00:00Z'),
  endsAt: new Date('2026-08-14T13:00:00Z'),
  recurrence: 'weekly',
  // Midnight on 31 December in Singapore.
  recursUntil: new Date('2026-12-30T16:00:00Z'),
  skippedDates: ['2026-08-21'],
  location: 'home',
  notes: null,
  link: null,
  createdBy: 'u1',
  createdAt: new Date('2026-08-01T00:00:00Z'),
}

describe('days in a time zone', () => {
  it('reads the day an instant falls on where the phone is', () => {
    const instant = new Date('2026-12-30T16:00:00Z')
    expect(zonedDateKey(instant, SG)).toBe('2026-12-31')
    expect(zonedDateKey(instant, 'UTC')).toBe('2026-12-30')
  })

  it('finds midnight of a day where the phone is', () => {
    expect(zonedMidnight('2026-12-31', SG)).toEqual(new Date('2026-12-30T16:00:00Z'))
    expect(zonedMidnight('2026-12-31', 'UTC')).toEqual(new Date('2026-12-31T00:00:00Z'))
  })

  it('handles summer time on both sides of a clock change', () => {
    expect(zonedMidnight('2026-07-01', LONDON)).toEqual(new Date('2026-06-30T23:00:00Z'))
    expect(zonedMidnight('2026-03-29', LONDON)).toEqual(new Date('2026-03-29T00:00:00Z'))
    expect(zonedMidnight('2026-10-25', LONDON)).toEqual(new Date('2026-10-24T23:00:00Z'))
  })

  it('goes there and back to the same day', () => {
    for (const key of ['2026-01-01', '2026-03-29', '2026-10-25', '2028-02-29']) {
      expect(zonedDateKey(zonedMidnight(key, LONDON), LONDON)).toBe(key)
    }
  })
})

describe('whole days across time zones', () => {
  // Midnight on 25 December where each phone is.
  it.each([
    ['Asia/Singapore', '2026-12-24T16:00:00Z'],
    ['America/Los_Angeles', '2026-12-25T08:00:00Z'],
    ['Pacific/Honolulu', '2026-12-25T10:00:00Z'],
    ['Pacific/Auckland', '2026-12-24T11:00:00Z'],
    ['Asia/Kolkata', '2026-12-24T18:30:00Z'],
    ['Europe/London', '2026-12-25T00:00:00Z'],
  ])('reads midnight in %s as 25 December on every phone', (_, iso) => {
    for (const zone of [SG, 'America/New_York', 'Europe/London', 'Australia/Sydney']) {
      expect(midnightDayKey(new Date(iso), zone)).toBe('2026-12-25')
    }
  })

  it('keeps an all-day event on its day, and moves only an event with a time', () => {
    const london = 'Europe/London'
    const christmas = {
      ...eventRow,
      is_all_day: true,
      starts_at: '2026-12-24T16:00:00+00:00',
      ends_at: '2026-12-25T16:00:00+00:00',
      recurrence: null,
      recurs_until: null,
    }
    const read = toEvent(christmas, london)
    expect(read.startsAt).toEqual(new Date('2026-12-25T00:00:00Z'))
    expect(read.endsAt).toEqual(new Date('2026-12-26T00:00:00Z'))
    expect(toEvent({ ...christmas, is_all_day: false }, london).startsAt).toEqual(
      new Date('2026-12-24T16:00:00Z'),
    )
    const morning = { ...christmas, is_all_day: false, day_period: 'am', ends_at: null }
    expect(toEvent(morning, london).startsAt).toEqual(new Date('2026-12-25T00:00:00Z'))
  })
})

describe('badge rows', () => {
  const row = { id: 'b1', member_id: null, name: 'us', colour: '#C9A036', position: 2 }
  const badge = { id: 'b1', memberId: null, name: 'us', colour: '#C9A036', position: 2 }

  it('reads a row', () => {
    expect(toBadge(row)).toEqual(badge)
  })

  it('refuses a row that is not a badge', () => {
    expect(() => toBadge({ ...row, position: 'two' })).toThrow()
  })

  it('writes a new badge for the household, and only the editable parts on a change', () => {
    expect(toBadgeInsert(badge, 'h1')).toEqual({ ...row, household_id: 'h1' })
    expect(toBadgeChange(badge)).toEqual({ name: 'us', colour: '#C9A036', position: 2 })
  })
})

describe('event rows', () => {
  it('reads a row, putting the last repeat day at midnight in the phone zone', () => {
    expect(toEvent(eventRow, SG)).toEqual(event)
  })

  it('reads empty optional fields as null', () => {
    const read = toEvent({ ...eventRow, ends_at: null, recurs_until: null, recurrence: null }, SG)
    expect(read.endsAt).toBeNull()
    expect(read.recursUntil).toBeNull()
  })

  it('refuses a row with an unknown repeat', () => {
    expect(() => toEvent({ ...eventRow, recurrence: 'hourly' }, SG)).toThrow()
  })

  it('writes the changeable fields, with the last repeat day as a plain date', () => {
    expect(toEventChange(event, SG)).toEqual({
      badge_id: 'b1',
      title: 'dinner',
      is_all_day: false,
      day_period: null,
      starts_at: '2026-08-14T11:00:00.000Z',
      ends_at: '2026-08-14T13:00:00.000Z',
      recurrence: 'weekly',
      recurs_until: '2026-12-31',
      skipped_dates: ['2026-08-21'],
      location: 'home',
      notes: null,
      link: null,
    })
    expect(toEventChange({ ...event, endsAt: null, recursUntil: null }, SG)).toMatchObject({
      ends_at: null,
      recurs_until: null,
    })
  })

  it('writes a new event with its id and household, leaving who and when to the database', () => {
    const insert = toEventInsert(event, 'h1', SG)
    expect(insert).toMatchObject({ id: 'e1', household_id: 'h1', title: 'dinner' })
    expect(insert).not.toHaveProperty('created_by')
    expect(insert).not.toHaveProperty('created_at')
  })
})

describe('soft deletes', () => {
  it('marks a row deleted with who and when, and Undo clears all three', () => {
    expect(softDeleteColumns('u1', new Date('2026-08-01T00:00:00Z'))).toEqual({
      is_deleted: true,
      deleted_at: '2026-08-01T00:00:00.000Z',
      deleted_by: 'u1',
    })
    expect(RESTORE_COLUMNS).toEqual({ is_deleted: false, deleted_at: null, deleted_by: null })
  })
})

describe('picking a column', () => {
  it('reads one text column from each row', () => {
    expect(pickColumn([{ event_id: 'a' }, { event_id: 'b' }], 'event_id')).toEqual(['a', 'b'])
    expect(pickColumn([], 'event_id')).toEqual([])
  })

  it('refuses rows without it', () => {
    expect(() => pickColumn([{ other: 'a' }], 'event_id')).toThrow()
    expect(() => pickColumn(null, 'event_id')).toThrow()
  })
})
