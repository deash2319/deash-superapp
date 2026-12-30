import { describe, expect, it } from 'vitest'
import type { CalendarEvent, EventDraft } from '../domain/calendar-event.entity'
import { createMemoryEventRepository } from './calendar-event.memory-repository'
import { restoreEvents } from './calendar-restore-events.use-case'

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

describe('restoreEvents', () => {
  it('brings deleted events back as they were', async () => {
    const events = createMemoryEventRepository([stored])
    await events.softDelete(['e1'])
    expect(await restoreEvents({ events })(['e1'])).toEqual({ ok: true, value: undefined })
    expect(await events.findById('e1')).toMatchObject(stored)
  })

  it('refuses ids that are not text', async () => {
    const events = createMemoryEventRepository()
    expect(await restoreEvents({ events })([''])).toEqual({ ok: false, error: 'invalid-input' })
  })
})
