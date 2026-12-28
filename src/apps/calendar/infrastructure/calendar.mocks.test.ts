import { describe, expect, it } from 'vitest'
import { dateKey } from '../domain/calendar-day.entity'
import { eventDraftSchema } from '../domain/calendar-event.entity'
import {
  createCalendarMocks,
  createEmptyCalendar,
  MOCK_BADGES,
  MOCK_MEMBERS,
  MOCK_PARTNER_ID,
  MOCK_USER_ID,
} from './calendar.mocks'

// Monday 10 August 2026, noon.
const now = new Date(2026, 7, 10, 12)

describe('createCalendarMocks', () => {
  const data = createCalendarMocks(now)

  it('gives each person a badge plus one shared badge', () => {
    expect(data.userId).toBe(MOCK_USER_ID)
    expect(data.badges.map((badge) => badge.memberId)).toEqual([
      MOCK_PARTNER_ID,
      MOCK_USER_ID,
      null,
    ])
  })

  it('only makes events that the event sheet would accept', () => {
    for (const event of data.events) {
      expect(eventDraftSchema.safeParse(event).success, event.title).toBe(true)
    }
  })

  it('puts every event on a badge that exists', () => {
    const badgeIds = new Set(data.badges.map((badge) => badge.id))
    for (const event of data.events) expect(badgeIds.has(event.badgeId)).toBe(true)
  })

  it('gives every event its own id', () => {
    const ids = data.events.map((event) => event.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('builds the dates around the day it is given', () => {
    const dentist = data.events.find((event) => event.id === 'mock-dentist')
    expect(dentist && dateKey(dentist.startsAt)).toBe('2026-08-11')
    const gym = data.events.find((event) => event.id === 'mock-gym')
    expect(gym?.skippedDates).toEqual(['2026-08-17'])
  })

  it('leaves the partner’s newer events unseen, so the new-events sheet has something to show', () => {
    expect(data.seenEventIds).toEqual(['mock-gym'])
    const fromPartner = data.events.filter((event) => event.createdBy === MOCK_PARTNER_ID)
    expect(fromPartner.map((event) => event.id)).toEqual([
      'mock-gym',
      'mock-offsite',
      'mock-birthday',
    ])
  })

  it('returns fresh copies, so one test cannot change another’s data', () => {
    const other = createCalendarMocks(now)
    expect(other.badges).not.toBe(data.badges)
    expect(other.badges).toEqual(data.badges)
  })
})

describe('createEmptyCalendar', () => {
  it('keeps the badges and has no events or seen marks', () => {
    const empty = createEmptyCalendar()
    expect(empty.badges).toEqual(MOCK_BADGES)
    expect(empty.events).toEqual([])
    expect(empty.seenEventIds).toEqual([])
  })
})

describe('MOCK_MEMBERS', () => {
  it('has a member for every sample person badge', () => {
    const memberIds = MOCK_BADGES.flatMap((badge) => (badge.memberId ? [badge.memberId] : []))
    expect(MOCK_MEMBERS.map((member) => member.id).sort()).toEqual(memberIds.sort())
  })
})
