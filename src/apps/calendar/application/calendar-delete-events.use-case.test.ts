import { describe, expect, it } from 'vitest'
import type { CalendarEvent, EventDraft } from '../domain/calendar-event.entity'
import { deleteEvents } from './calendar-delete-events.use-case'
import { createMemoryEventRepository } from './calendar-event.memory-repository'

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

describe('deleteEvents', () => {
  it('hides the events from reads', async () => {
    const events = createMemoryEventRepository([stored, { ...stored, id: 'e2' }])
    expect(await deleteEvents({ events })(['e1'])).toEqual({ ok: true, value: undefined })
    expect((await events.listLive()).map((item) => item.id)).toEqual(['e2'])
  })

  it('refuses an empty list', async () => {
    const events = createMemoryEventRepository([stored])
    expect(await deleteEvents({ events })([])).toEqual({ ok: false, error: 'invalid-input' })
  })
})
