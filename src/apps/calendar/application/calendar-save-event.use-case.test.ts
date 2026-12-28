import { describe, expect, it } from 'vitest'
import type { CalendarEvent, EventDraft } from '../domain/calendar-event.entity'
import { createMemoryBadgeRepository } from './calendar-badge.memory-repository'
import { createMemoryEventRepository } from './calendar-event.memory-repository'
import { saveEvent } from './calendar-save-event.use-case'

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

const setUp = () => {
  const events = createMemoryEventRepository([{ ...stored, skippedDates: ['2026-12-21'] }])
  const save = saveEvent({ events, badges: createMemoryBadgeRepository([badge]) })
  return { events, save }
}

describe('saveEvent', () => {
  it('saves the new fields and keeps who added it and the skipped days', async () => {
    const { events, save } = setUp()
    const result = await save({ id: 'e1', draft: { ...draft, title: 'late dinner' } })
    expect(result).toEqual({ ok: true, value: undefined })
    expect(await events.findById('e1')).toEqual({
      ...stored,
      title: 'late dinner',
      skippedDates: ['2026-12-21'],
    })
  })

  it('takes a whole stored event too, for Undo, keeping only the draft fields', async () => {
    const { events, save } = setUp()
    const undone: CalendarEvent = { ...stored, title: 'undone', createdBy: 'someone' }
    await save({ id: 'e1', draft: undone })
    expect(await events.findById('e1')).toMatchObject({ title: 'undone', createdBy: 'u2' })
  })

  it('refuses a draft that breaks the rules', async () => {
    const { save } = setUp()
    expect(await save({ id: 'e1', draft: { ...draft, title: '' } })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })

  it('refuses a missing event or badge', async () => {
    const { save } = setUp()
    expect(await save({ id: 'gone', draft })).toEqual({ ok: false, error: 'not-found' })
    expect(await save({ id: 'e1', draft: { ...draft, badgeId: 'gone' } })).toEqual({
      ok: false,
      error: 'not-found',
    })
  })
})
