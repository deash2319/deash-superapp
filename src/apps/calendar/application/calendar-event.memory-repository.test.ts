import { describe, expect, it } from 'vitest'
import type { CalendarEvent } from '../domain/calendar-event.entity'
import { createMemoryEventRepository } from './calendar-event.memory-repository'

const event = (id: string, day: number, title = id): CalendarEvent => ({
  id,
  title,
  badgeId: 'b1',
  isAllDay: false,
  dayPeriod: null,
  startsAt: new Date(2026, 11, day, 9),
  endsAt: null,
  recurrence: null,
  recursUntil: null,
  skippedDates: [],
  location: null,
  notes: null,
  link: null,
  createdBy: 'u1',
  createdAt: new Date(2026, 11, 1),
})

describe('memory event repository', () => {
  it('lists live events by start time', async () => {
    const events = createMemoryEventRepository([event('late', 20), event('early', 2)])
    expect((await events.listLive()).map((item) => item.id)).toEqual(['early', 'late'])
  })

  it('finds an event by id, or null when it is not there', async () => {
    const events = createMemoryEventRepository([event('e1', 2)])
    expect(await events.findById('e1')).toMatchObject(event('e1', 2))
    expect(await events.findById('missing')).toBeNull()
  })

  it('adds and updates events', async () => {
    const events = createMemoryEventRepository()
    await events.add(event('e1', 2))
    const found = await events.findById('e1')
    if (!found) throw new Error('It was just added')
    expect(await events.update({ ...found, title: 'renamed' })).toBe(true)
    expect(await events.update({ ...found, id: 'missing' })).toBe(false)
    expect(await events.listLive()).toEqual([event('e1', 2, 'renamed')])
  })

  it('soft deletes: the event is hidden from reads but kept, so it can be restored', async () => {
    const events = createMemoryEventRepository([event('e1', 2), event('e2', 3)])
    await events.softDelete(['e1', 'missing'])
    expect(await events.findById('e1')).toBeNull()
    expect((await events.listLive()).map((item) => item.id)).toEqual(['e2'])

    await events.restore(['e1'])
    expect(await events.findById('e1')).toMatchObject(event('e1', 2))
  })

  it('updates nothing when the event was saved or deleted since it was read', async () => {
    const events = createMemoryEventRepository([event('e1', 2)])
    const found = await events.findById('e1')
    if (!found) throw new Error('It is in the seed')
    await events.update({ ...found, title: 'theirs' })
    expect(await events.update({ ...found, title: 'mine' })).toBe(false)
    const latest = await events.findById('e1')
    expect(latest?.title).toBe('theirs')

    await events.softDelete(['e1'])
    expect(await events.update({ ...found, ...latest, title: 'mine' })).toBe(false)
  })
})
