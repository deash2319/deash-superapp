import { describe, expect, it } from 'vitest'
import type { CalendarEvent } from '../domain/calendar-event.entity'
import { createMemoryBadgeRepository } from './calendar-badge.memory-repository'
import { createMemoryEventRepository } from './calendar-event.memory-repository'
import { getCalendar } from './calendar-get-calendar.use-case'
import { createMemorySeenRepository } from './calendar-seen.memory-repository'
import { createMemoryViewSettingsRepository } from './calendar-view-settings.memory-repository'

const dinner: CalendarEvent = {
  id: 'e1',
  title: 'dinner',
  badgeId: 'b1',
  isAllDay: false,
  dayPeriod: null,
  startsAt: new Date(2026, 11, 14, 19),
  endsAt: null,
  recurrence: null,
  recursUntil: null,
  skippedDates: [],
  location: null,
  notes: null,
  link: null,
  createdBy: 'u2',
  createdAt: new Date(2026, 11, 1),
}

describe('getCalendar', () => {
  it('reads badges, live events, what this person has seen and how they like to see it', async () => {
    const events = createMemoryEventRepository([dinner, { ...dinner, id: 'gone' }])
    await events.softDelete(['gone'])
    const badge = { id: 'b1', memberId: null, name: 'us', colour: '#c9a036', position: 0 }
    const viewSettings = { laptopLayout: 'phone', showsFreeEvenings: true } as const
    const read = getCalendar({
      events,
      badges: createMemoryBadgeRepository([badge]),
      seen: createMemorySeenRepository(['e1']),
      settings: createMemoryViewSettingsRepository(viewSettings),
      userId: 'u1',
    })
    expect(await read()).toEqual({
      userId: 'u1',
      badges: [badge],
      events: [dinner],
      seenEventIds: ['e1'],
      viewSettings,
    })
  })
})
