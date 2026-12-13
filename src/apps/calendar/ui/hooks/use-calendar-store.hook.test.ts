import { describe, expect, it } from 'vitest'
import { dateKey } from '../../domain/calendar-day.entity'
import type { EventDraft } from '../../domain/calendar-event.entity'
import { createCalendarMocks, MOCK_USER_ID } from '../calendar-mock.constants'
import { calendarReducer } from './use-calendar-store.hook'

const now = new Date(2026, 7, 10, 12)
const start = () => createCalendarMocks(now)

const draft: EventDraft = {
  title: 'picnic',
  badgeId: 'badge-us',
  isAllDay: false,
  dayPeriod: null,
  startsAt: new Date(2026, 7, 15, 11),
  endsAt: null,
  recurrence: null,
  recursUntil: null,
  location: null,
  notes: null,
  link: null,
}

describe('calendarReducer', () => {
  it('adds an event as the signed-in person, in start order', () => {
    const data = calendarReducer(start(), { type: 'addEvent', draft, now })
    const added = data.events.find((event) => event.title === 'picnic')
    expect(added).toMatchObject({ createdBy: MOCK_USER_ID, skippedDates: [] })
    const starts = data.events.map((event) => event.startsAt.getTime())
    expect(starts).toEqual([...starts].sort((a, b) => a - b))
  })

  it('saves changes but keeps skipped days and who made it', () => {
    const data = calendarReducer(start(), {
      type: 'saveEvent',
      id: 'mock-gym',
      draft: { ...draft, title: 'gym (legs)', recurrence: 'weekly' },
    })
    const gym = data.events.find((event) => event.id === 'mock-gym')
    expect(gym?.title).toBe('gym (legs)')
    expect(gym?.skippedDates).toHaveLength(1)
    expect(gym?.createdBy).toBe('member-ash')
  })

  it('hides deleted events and can put them back', () => {
    const before = start()
    const deleted = calendarReducer(before, { type: 'deleteEvents', ids: ['mock-dinner'] })
    expect(deleted.events.some((event) => event.id === 'mock-dinner')).toBe(false)
    const dinner = before.events.filter((event) => event.id === 'mock-dinner')
    const restored = calendarReducer(deleted, { type: 'restoreEvents', events: dinner })
    expect(restored.events.filter((event) => event.id === 'mock-dinner')).toHaveLength(1)
    // Restoring twice adds nothing.
    expect(
      calendarReducer(restored, { type: 'restoreEvents', events: dinner }).events,
    ).toHaveLength(restored.events.length)
  })

  it('skips one day of a repeat', () => {
    const day = new Date(2026, 7, 17, 7)
    const data = calendarReducer(start(), { type: 'skipDay', id: 'mock-gym', day })
    expect(data.events.find((event) => event.id === 'mock-gym')?.skippedDates).toContain(
      dateKey(day),
    )
  })

  it('brings a skipped day back and keeps the other skipped days', () => {
    const day = new Date(2026, 7, 24, 7)
    const skipped = calendarReducer(start(), { type: 'skipDay', id: 'mock-gym', day })
    const before = skipped.events.find((event) => event.id === 'mock-gym')?.skippedDates ?? []
    const data = calendarReducer(skipped, { type: 'unskipDay', id: 'mock-gym', day })
    expect(data.events.find((event) => event.id === 'mock-gym')?.skippedDates).toEqual(
      before.filter((key) => key !== dateKey(day)),
    )
  })

  it('renames and recolours a badge', () => {
    const data = calendarReducer(start(), {
      type: 'saveBadge',
      id: 'badge-us',
      change: { name: 'both', colour: '#123456' },
    })
    expect(data.badges.find((badge) => badge.id === 'badge-us')).toMatchObject({
      name: 'both',
      colour: '#123456',
    })
  })

  it('marks events as seen once', () => {
    const data = calendarReducer(start(), { type: 'markSeen', ids: ['mock-gym', 'mock-offsite'] })
    expect(data.seenEventIds).toEqual(['mock-gym', 'mock-offsite'])
  })
})
