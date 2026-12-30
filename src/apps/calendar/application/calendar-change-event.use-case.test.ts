import { describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '../domain/calendar-event.entity'
import { changeEvent } from './calendar-change-event.use-case'
import { createMemoryEventRepository } from './calendar-event.memory-repository'
import type { EventRepository } from './calendar-event.repository'

const stored: CalendarEvent = {
  id: 'e1',
  title: 'dinner',
  badgeId: 'b1',
  isAllDay: false,
  dayPeriod: null,
  startsAt: new Date(2026, 11, 14, 19),
  endsAt: null,
  recurrence: 'weekly',
  recursUntil: null,
  skippedDates: [],
  location: null,
  notes: null,
  link: null,
  createdBy: 'u2',
  createdAt: new Date(2026, 11, 1),
}

/** Has the other person save something between this one's read and write, `times` times over. */
const interrupted = (events: EventRepository, times: number, theirs: Partial<CalendarEvent>) => {
  let left = times
  return {
    ...events,
    findById: async (id: string) => {
      const found = await events.findById(id)
      if (found && left > 0) {
        left -= 1
        await events.update({ ...found, ...theirs, notes: `change ${left}` })
      }
      return found
    },
  }
}

const rename = vi.fn((event: CalendarEvent) => ({
  ok: true as const,
  value: { ...event, title: 'late dinner' },
}))

describe('changeEvent', () => {
  it('saves the change', async () => {
    const events = createMemoryEventRepository([stored])
    expect(await changeEvent({ events })('e1', rename)).toEqual({ ok: true, value: undefined })
    expect(await events.findById('e1')).toMatchObject({ title: 'late dinner' })
  })

  it('tries once more, on the newer event, when someone saved in between', async () => {
    const events = createMemoryEventRepository([stored])
    const change = changeEvent({ events: interrupted(events, 1, { location: 'home' }) })
    expect(await change('e1', rename)).toEqual({ ok: true, value: undefined })
    expect(await events.findById('e1')).toMatchObject({ title: 'late dinner', location: 'home' })
  })

  it('gives up rather than write over them when it happens again', async () => {
    const events = createMemoryEventRepository([stored])
    const change = changeEvent({ events: interrupted(events, 2, { location: 'home' }) })
    expect(await change('e1', rename)).toEqual({ ok: false, error: 'changed-meanwhile' })
    expect(await events.findById('e1')).toMatchObject({ title: 'dinner', location: 'home' })
  })

  it('writes nothing when the change is refused, or the event is gone', async () => {
    const events = createMemoryEventRepository([stored])
    const update = vi.spyOn(events, 'update')
    const change = changeEvent({ events })
    const refuse = () => ({ ok: false as const, error: 'changed-meanwhile' as const })
    expect(await change('e1', refuse)).toEqual({ ok: false, error: 'changed-meanwhile' })
    expect(await change('gone', rename)).toEqual({ ok: false, error: 'not-found' })
    expect(update).not.toHaveBeenCalled()
  })
})
