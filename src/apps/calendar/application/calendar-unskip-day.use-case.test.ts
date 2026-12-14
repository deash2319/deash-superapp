import { describe, expect, it } from 'vitest'
import type { CalendarEvent, EventDraft } from '../domain/calendar-event.entity'
import { createMemoryEventRepository } from './calendar-event.memory-repository'
import { unskipDay } from './calendar-unskip-day.use-case'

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

const weekly: CalendarEvent = {
  ...stored,
  recurrence: 'weekly',
  skippedDates: ['2026-12-21', '2026-12-28'],
}

describe('unskipDay', () => {
  it('puts the day back into the series', async () => {
    const events = createMemoryEventRepository([weekly])
    expect(await unskipDay({ events })({ id: 'e1', day: '2026-12-21' })).toEqual({
      ok: true,
      value: undefined,
    })
    expect((await events.findById('e1'))?.skippedDates).toEqual(['2026-12-28'])
  })

  it('refuses a bad day and a missing event', async () => {
    const unskip = unskipDay({ events: createMemoryEventRepository([weekly]) })
    expect(await unskip({ id: 'e1', day: 'soon' })).toEqual({ ok: false, error: 'invalid-input' })
    expect(await unskip({ id: 'gone', day: '2026-12-21' })).toEqual({
      ok: false,
      error: 'not-found',
    })
  })
})
