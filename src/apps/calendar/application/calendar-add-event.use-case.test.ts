import { describe, expect, it } from 'vitest'
import type { CalendarEvent, EventDraft } from '../domain/calendar-event.entity'
import { addEvent } from './calendar-add-event.use-case'
import { createMemoryBadgeRepository } from './calendar-badge.memory-repository'
import { createMemoryEventRepository } from './calendar-event.memory-repository'

const badge = { id: 'b1', memberId: null, name: 'us', colour: '#c9a036', position: 0 }

const draft: EventDraft = {
  title: 'dinner',
  badgeId: 'b1',
  isAllDay: false,
  dayPeriod: null,
  startsAt: new Date(2026, 11, 14, 19),
  endsAt: new Date(2026, 11, 14, 21),
  recurrence: null,
  recursUntil: null,
  location: null,
  notes: null,
  link: null,
}

const stored: CalendarEvent = {
  ...draft,
  id: 'e1',
  skippedDates: [],
  createdBy: 'u2',
  createdAt: new Date(2026, 11, 1),
}

const now = new Date(2026, 11, 14, 8)

const setUp = () => {
  const events = createMemoryEventRepository()
  const add = addEvent({
    events,
    badges: createMemoryBadgeRepository([badge]),
    userId: 'u1',
    now: () => now,
  })
  return { events, add }
}

describe('addEvent', () => {
  it('saves the event under the id the browser chose, as added by this person now', async () => {
    const { events, add } = setUp()
    expect(await add({ id: 'e1', draft })).toEqual({ ok: true, value: undefined })
    expect(await events.findById('e1')).toMatchObject({
      ...stored,
      createdBy: 'u1',
      createdAt: now,
    })
  })

  it('refuses a draft that breaks the rules', async () => {
    const { events, add } = setUp()
    const backwards = { ...draft, endsAt: new Date(2026, 11, 14, 18) }
    expect(await add({ id: 'e1', draft: backwards })).toEqual({ ok: false, error: 'invalid-input' })
    expect(await events.listLive()).toEqual([])
  })

  it('refuses a badge that does not exist', async () => {
    const { add } = setUp()
    expect(await add({ id: 'e1', draft: { ...draft, badgeId: 'gone' } })).toEqual({
      ok: false,
      error: 'not-found',
    })
  })
})
