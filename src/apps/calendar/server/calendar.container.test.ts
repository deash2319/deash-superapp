import { describe, expect, it, vi } from 'vitest'
import { createMemoryBadgeRepository } from '../application/calendar-badge.memory-repository'
import { createMemoryEventRepository } from '../application/calendar-event.memory-repository'
import { createMemoryMemberRepository } from '../application/calendar-member.memory-repository'
import { createMemorySeenRepository } from '../application/calendar-seen.memory-repository'
import { createMemoryViewSettingsRepository } from '../application/calendar-view-settings.memory-repository'
import type { EventDraft } from '../domain/calendar-event.entity'
import { createCalendarContainer, createMockCalendarContainer } from './calendar.container'

const now = new Date(2026, 11, 14, 8)

const draft: EventDraft = {
  title: 'dinner',
  badgeId: 'placeholder',
  isAllDay: false,
  dayPeriod: null,
  startsAt: new Date(2026, 11, 14, 19),
  endsAt: null,
  recurrence: 'weekly',
  recursUntil: null,
  location: null,
  notes: null,
  link: null,
}

const emptyContainer = () =>
  createCalendarContainer(
    {
      events: createMemoryEventRepository(),
      badges: createMemoryBadgeRepository(),
      seen: createMemorySeenRepository(),
      settings: createMemoryViewSettingsRepository(),
      members: createMemoryMemberRepository([{ id: 'u1', name: 'deon' }]),
    },
    { userId: 'u1', newId: () => crypto.randomUUID(), now: () => now },
  )

const loaded = async (app: ReturnType<typeof emptyContainer>) => {
  const result = await app.load()
  if (!result.ok) throw new Error(result.error)
  return result.value
}

describe('createCalendarContainer', () => {
  it('sets up badges on the first load', async () => {
    const data = await loaded(emptyContainer())
    expect(data.userId).toBe('u1')
    expect(data.badges.map((badge) => badge.name)).toEqual(['deon', 'us'])
  })

  it('opening an existing calendar writes nothing', async () => {
    const badges = createMemoryBadgeRepository([
      { id: 'b1', memberId: 'u1', name: 'deon', colour: '#5B5FEF', position: 0 },
      { id: 'b2', memberId: null, name: 'us', colour: '#ffdda2', position: 1 },
    ])
    const add = vi.spyOn(badges, 'add')
    const listMembers = vi.fn(async () => [{ id: 'u1', name: 'deon' }])
    const app = createCalendarContainer(
      {
        events: createMemoryEventRepository(),
        badges,
        seen: createMemorySeenRepository(),
        settings: createMemoryViewSettingsRepository(),
        members: { listMembers },
      },
      { userId: 'u1' },
    )
    const data = await loaded(app)
    expect(data.badges.map((badge) => badge.id)).toEqual(['b1', 'b2'])
    expect(add).not.toHaveBeenCalled()
    expect(listMembers).not.toHaveBeenCalled()
  })

  it('runs every use case on the same repositories', async () => {
    const app = emptyContainer()
    const [, shared] = (await loaded(app)).badges
    const badgeId = shared?.id ?? ''

    await app.addEvent({ id: 'e1', draft: { ...draft, badgeId } })
    await app.addEvent({ id: 'e2', draft: { ...draft, badgeId, title: 'lunch' } })
    const was = { ...draft, badgeId }
    await app.saveEvent({ id: 'e1', draft: { ...was, title: 'late dinner' }, was })
    await app.skipDay({ id: 'e1', day: '2026-12-21' })
    await app.skipDay({ id: 'e1', day: '2026-12-28' })
    await app.unskipDay({ id: 'e1', day: '2026-12-28' })
    await app.deleteEvents(['e1', 'e2'])
    await app.restoreEvents(['e1'])
    await app.saveBadge({ id: badgeId, change: { name: 'both' } })
    await app.markSeen(['e1'])
    await app.saveViewSettings({ laptopLayout: 'phone' })

    const data = await loaded(app)
    expect(data.events).toMatchObject([
      { id: 'e1', title: 'late dinner', skippedDates: ['2026-12-21'], createdBy: 'u1' },
    ])
    expect(data.badges.map((badge) => badge.name)).toEqual(['deon', 'both'])
    expect(data.seenEventIds).toEqual(['e1'])
    expect(data.viewSettings).toEqual({ laptopLayout: 'phone', showsFreeEvenings: false })
  })
})

describe('createMockCalendarContainer', () => {
  it('starts on the sample calendar or an empty one', async () => {
    const sample = await createMockCalendarContainer('sample', now).load()
    const empty = await createMockCalendarContainer('empty', now).load()
    expect(sample.ok && sample.value.events.length).toBeGreaterThan(0)
    expect(empty.ok && empty.value.events).toEqual([])
    expect(empty.ok && empty.value.badges).toHaveLength(3)
  })
})
