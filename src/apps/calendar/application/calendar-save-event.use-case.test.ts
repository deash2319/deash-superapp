import { describe, expect, it } from 'vitest'
import type { CalendarEvent, EventDraft } from '../domain/calendar-event.entity'
import { createMemoryBadgeRepository } from './calendar-badge.memory-repository'
import { createMemoryEventRepository } from './calendar-event.memory-repository'
import type { EventRepository } from './calendar-event.repository'
import { saveEvent } from './calendar-save-event.use-case'
import { skipDay } from './calendar-skip-day.use-case'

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
    const result = await save({
      id: 'e1',
      draft: { ...draft, title: 'late dinner' },
      was: draft,
    })
    expect(result).toEqual({ ok: true, value: undefined })
    expect((await events.listLive())[0]).toEqual({
      ...stored,
      title: 'late dinner',
      skippedDates: ['2026-12-21'],
    })
  })

  it('takes a whole stored event too, for Undo, keeping only the draft fields', async () => {
    const { events, save } = setUp()
    const undone: CalendarEvent = { ...stored, title: 'undone', createdBy: 'someone' }
    await save({ id: 'e1', draft: undone, was: draft })
    expect(await events.findById('e1')).toMatchObject({ title: 'undone', createdBy: 'u2' })
  })

  it('refuses a draft that breaks the rules', async () => {
    const { save } = setUp()
    expect(await save({ id: 'e1', draft: { ...draft, title: '' }, was: draft })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })

  it('refuses a missing event or badge', async () => {
    const { save } = setUp()
    expect(await save({ id: 'gone', draft, was: draft })).toEqual({ ok: false, error: 'not-found' })
    expect(await save({ id: 'e1', draft: { ...draft, badgeId: 'gone' }, was: draft })).toEqual({
      ok: false,
      error: 'not-found',
    })
  })

  describe('when the other person changed it since it was opened', () => {
    const mine = { ...draft, title: 'late dinner' }
    const refused = { ok: false, error: 'changed-meanwhile' }

    it.each([
      ['the same field', { title: 'dinner at home' }],
      ['another field', { location: 'home' }],
    ])('saves nothing over %s', async (_, theirs) => {
      const { events, save } = setUp()
      await save({ id: 'e1', draft: { ...draft, ...theirs }, was: draft })
      expect(await save({ id: 'e1', draft: mine, was: draft })).toEqual(refused)
      expect(await events.findById('e1')).toMatchObject({ ...draft, ...theirs })
    })

    it('does not count your own save just before', async () => {
      const { events, save } = setUp()
      await save({ id: 'e1', draft: mine, was: draft })
      const again = { ...mine, notes: 'bring wine' }
      expect((await save({ id: 'e1', draft: again, was: mine })).ok).toBe(true)
      expect(await events.findById('e1')).toMatchObject(again)
    })

    it('keeps their edit when you undo yours', async () => {
      const { events, save } = setUp()
      await save({ id: 'e1', draft: mine, was: draft })
      await save({ id: 'e1', draft: { ...mine, location: 'home' }, was: mine })
      expect(await save({ id: 'e1', draft, was: mine })).toEqual(refused)
      expect(await events.findById('e1')).toMatchObject({ title: 'late dinner', location: 'home' })
    })

    it('is fine when the event already is what you want, as when a save is sent twice', async () => {
      const { save } = setUp()
      await save({ id: 'e1', draft: mine, was: draft })
      expect((await save({ id: 'e1', draft: mine, was: draft })).ok).toBe(true)
    })
  })

  it('keeps a day taken out of the series while the edit was being saved', async () => {
    const { events } = setUp()
    let hasSkipped = false
    const meanwhile: EventRepository = {
      ...events,
      findById: async (id) => {
        const found = await events.findById(id)
        if (!hasSkipped) {
          hasSkipped = true
          await skipDay({ events })({ id, day: '2026-12-28' })
        }
        return found
      },
    }
    const save = saveEvent({ events: meanwhile, badges: createMemoryBadgeRepository([badge]) })
    const result = await save({ id: 'e1', draft: { ...draft, title: 'late dinner' }, was: draft })
    expect(result.ok).toBe(true)
    expect(await events.findById('e1')).toMatchObject({
      title: 'late dinner',
      skippedDates: ['2026-12-21', '2026-12-28'],
    })
  })
})
