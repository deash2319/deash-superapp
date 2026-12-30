import { describe, expect, it } from 'vitest'
import type { CalendarEvent, EventDraft } from '../domain/calendar-event.entity'
import { createMemoryEventRepository } from './calendar-event.memory-repository'
import type { EventRepository } from './calendar-event.repository'
import { skipDay } from './calendar-skip-day.use-case'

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

const weekly: CalendarEvent = { ...stored, recurrence: 'weekly', skippedDates: ['2026-12-21'] }

describe('skipDay', () => {
  it('adds the day to the skipped days once', async () => {
    const events = createMemoryEventRepository([weekly])
    const skip = skipDay({ events })
    expect(await skip({ id: 'e1', day: '2026-12-28' })).toEqual({ ok: true, value: undefined })
    await skip({ id: 'e1', day: '2026-12-28' })
    expect((await events.findById('e1'))?.skippedDates).toEqual(['2026-12-21', '2026-12-28'])
  })

  it('refuses a day that is not YYYY-MM-DD, and a missing event', async () => {
    const skip = skipDay({ events: createMemoryEventRepository([weekly]) })
    expect(await skip({ id: 'e1', day: '28/12/2026' })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await skip({ id: 'gone', day: '2026-12-28' })).toEqual({
      ok: false,
      error: 'not-found',
    })
  })

  it('does not undo an edit the other person saves at the same moment', async () => {
    const events = createMemoryEventRepository([weekly])
    let hasSaved = false
    const meanwhile: EventRepository = {
      ...events,
      findById: async (id) => {
        const found = await events.findById(id)
        if (found && !hasSaved) {
          hasSaved = true
          await events.update({ ...found, title: 'late dinner' })
        }
        return found
      },
    }
    expect((await skipDay({ events: meanwhile })({ id: 'e1', day: '2026-12-28' })).ok).toBe(true)
    expect(await events.findById('e1')).toMatchObject({
      title: 'late dinner',
      skippedDates: ['2026-12-21', '2026-12-28'],
    })
  })
})
