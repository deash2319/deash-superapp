import { describe, expect, it } from 'vitest'
import type { CalendarEvent } from '../domain/calendar-event.entity'
import { createSupabaseEventRepository } from './calendar-event.supabase-repository'
import { argsOf, createCalendarSupabaseFake, didCall, eqFilters } from './calendar-supabase.fake'

/** As Postgres sends it: to the microsecond, which a JavaScript Date would cut off. */
const UPDATED_AT = '2026-08-02T03:04:05.123456+00:00'

const row = {
  id: 'e1',
  badge_id: 'b1',
  title: 'dinner',
  is_all_day: false,
  day_period: null,
  starts_at: '2026-08-14T11:00:00+00:00',
  ends_at: null,
  recurrence: null,
  recurs_until: null,
  skipped_dates: [],
  location: null,
  notes: null,
  link: null,
  created_by: 'u1',
  created_at: '2026-08-01T00:00:00+00:00',
  updated_at: UPDATED_AT,
}

const event: CalendarEvent = {
  id: 'e1',
  badgeId: 'b1',
  title: 'dinner',
  isAllDay: false,
  dayPeriod: null,
  startsAt: new Date('2026-08-14T11:00:00Z'),
  endsAt: null,
  recurrence: null,
  recursUntil: null,
  skippedDates: [],
  location: null,
  notes: null,
  link: null,
  createdBy: 'u1',
  createdAt: new Date('2026-08-01T00:00:00Z'),
}

const setUp = (answer: Parameters<typeof createCalendarSupabaseFake>[0] = {}) => {
  const fake = createCalendarSupabaseFake(answer)
  const events = createSupabaseEventRepository({
    client: fake.client,
    householdId: 'h1',
    userId: 'u1',
    timeZone: 'Asia/Singapore',
  })
  return { ...fake, events }
}

describe('events in Supabase', () => {
  it('lists the household’s live events by start time', async () => {
    const { events, queries } = setUp({ 'calendar.events': { data: [row] } })
    await expect(events.listLive()).resolves.toEqual([event])
    expect(queries[0]?.schema).toBe('calendar')
    expect(eqFilters(queries[0])).toEqual({ household_id: 'h1', is_deleted: false })
    expect(argsOf(queries[0], 'order')).toEqual(['starts_at'])
  })

  it('reads on past the first 1,000 events', async () => {
    const rows = Array.from({ length: 1001 }, (_, index) => ({ ...row, id: `e${index}` }))
    const { events, queries } = setUp({
      'calendar.events': (calls) => {
        const [from, to] = calls.find(({ method }) => method === 'range')?.args as [number, number]
        return { data: rows.slice(from, to + 1) }
      },
    })
    const listed = await events.listLive()
    expect(listed).toHaveLength(1001)
    expect(listed.at(-1)?.id).toBe('e1000')
    expect(queries).toHaveLength(2)
  })

  it('finds one live event, or null', async () => {
    const found = setUp({ 'calendar.events': { data: [row] } })
    await expect(found.events.findById('e1')).resolves.toEqual({ ...event, version: UPDATED_AT })
    expect(eqFilters(found.queries[0])).toEqual({
      id: 'e1',
      household_id: 'h1',
      is_deleted: false,
    })
    const missing = setUp({ 'calendar.events': { data: [] } })
    await expect(missing.events.findById('e1')).resolves.toBeNull()
  })

  it('adds an event for the household', async () => {
    const { events, queries } = setUp()
    await events.add(event)
    expect(argsOf(queries[0], 'insert')?.[0]).toMatchObject({
      id: 'e1',
      household_id: 'h1',
      title: 'dinner',
    })
  })

  it('saves changes to a live event only, and only as it was read', async () => {
    const { events, queries } = setUp({ 'calendar.events': { data: [{ id: 'e1' }] } })
    const renamed = { ...event, title: 'late dinner', version: UPDATED_AT }
    await expect(events.update(renamed)).resolves.toBe(true)
    expect(argsOf(queries[0], 'update')?.[0]).toMatchObject({ title: 'late dinner' })
    expect(argsOf(queries[0], 'update')?.[0]).not.toHaveProperty('version')
    expect(eqFilters(queries[0])).toEqual({
      id: 'e1',
      household_id: 'h1',
      is_deleted: false,
      updated_at: UPDATED_AT,
    })
  })

  it('says so when no row matched, because someone saved in between', async () => {
    const { events } = setUp({ 'calendar.events': { data: [] } })
    await expect(events.update({ ...event, version: UPDATED_AT })).resolves.toBe(false)
  })

  it('soft deletes: marks rows deleted, never removes them', async () => {
    const { events, queries } = setUp()
    await events.softDelete(['e1', 'e2'])
    expect(didCall(queries[0], 'delete')).toBe(false)
    expect(argsOf(queries[0], 'update')?.[0]).toMatchObject({ is_deleted: true, deleted_by: 'u1' })
    expect(argsOf(queries[0], 'in')).toEqual(['id', ['e1', 'e2']])
    expect(eqFilters(queries[0])).toEqual({ household_id: 'h1', is_deleted: false })
  })

  it('restores deleted rows for Undo', async () => {
    const { events, queries } = setUp()
    await events.restore(['e1'])
    expect(argsOf(queries[0], 'update')?.[0]).toEqual({
      is_deleted: false,
      deleted_at: null,
      deleted_by: null,
    })
    expect(eqFilters(queries[0])).toEqual({ household_id: 'h1', is_deleted: true })
  })

  it('throws, saying what failed, when the database refuses', async () => {
    const { events } = setUp({ 'calendar.events': { error: { message: 'denied' } } })
    await expect(events.listLive()).rejects.toThrow('calendar: list events failed: denied')
    await expect(events.findById('e1')).rejects.toThrow('find event')
    await expect(events.add(event)).rejects.toThrow('add event')
    await expect(events.update({ ...event, version: UPDATED_AT })).rejects.toThrow('save event')
    await expect(events.softDelete(['e1'])).rejects.toThrow('delete events')
    await expect(events.restore(['e1'])).rejects.toThrow('restore events')
  })
})
