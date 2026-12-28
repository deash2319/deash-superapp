// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import type { Badge } from '../domain/calendar-badge.entity'
import type { CalendarEvent } from '../domain/calendar-event.entity'
import {
  ASK_WINDOWS,
  badgeLegend,
  createCalendarAssistantSource,
  summariseWindow,
  windowDays,
} from './calendar.assistant'

// The reads ask the database as the signed-in person; here it answers with `badges` and `events`.
const db = vi.hoisted(() => ({
  getViewer: vi.fn(),
  listBadges: vi.fn(),
  listEvents: vi.fn(),
}))
vi.mock('@/lib/auth/viewer', () => ({ getViewer: db.getViewer }))
vi.mock('../infrastructure/calendar-badge.supabase-repository', () => ({
  createSupabaseBadgeRepository: () => ({ listLive: db.listBadges }),
}))
vi.mock('../infrastructure/calendar-event.supabase-repository', () => ({
  createSupabaseEventRepository: () => ({ listLive: db.listEvents }),
}))

const ZONE = 'Asia/Singapore'
const DEON = 'user-deon'
const ASH = 'user-ash'

const badges: Badge[] = [
  { id: 'b-us', memberId: null, name: 'us', colour: '#ffdda2', position: 2 },
  { id: 'b-ash', memberId: ASH, name: 'ash', colour: '#ffd3ea', position: 0 },
  { id: 'b-deon', memberId: DEON, name: 'deon', colour: '#5B5FEF', position: 1 },
]

// Singapore is UTC+8: 11:00 UTC is 7pm there.
const event = (
  fields: Partial<CalendarEvent> & Pick<CalendarEvent, 'id' | 'title' | 'badgeId' | 'startsAt'>,
): CalendarEvent => ({
  isAllDay: false,
  dayPeriod: null,
  endsAt: null,
  recurrence: null,
  recursUntil: null,
  skippedDates: [],
  location: 'Somewhere private',
  notes: 'A private note',
  link: null,
  createdBy: DEON,
  createdAt: new Date('2026-12-01T00:00:00Z'),
  ...fields,
})

const events: CalendarEvent[] = [
  event({ id: 'e1', title: 'Dinner', badgeId: 'b-us', startsAt: new Date('2026-12-21T11:00:00Z') }),
  event({
    id: 'e2',
    title: 'Dance practice',
    badgeId: 'b-deon',
    startsAt: new Date('2026-12-23T11:00:00Z'),
  }),
  event({
    id: 'e3',
    title: 'Old lunch',
    badgeId: 'b-ash',
    startsAt: new Date('2026-12-10T04:00:00Z'),
  }),
  event({
    id: 'e4',
    title: 'Far trip',
    badgeId: 'b-us',
    startsAt: new Date('2027-02-01T00:00:00Z'),
  }),
  event({
    id: 'e5',
    title: 'Too far',
    badgeId: 'b-us',
    startsAt: new Date('2027-06-01T00:00:00Z'),
  }),
]

const data = { userId: DEON, badges, events }
const today = '2026-12-21'

describe('calendar ask windows', () => {
  it('lists the days of a window from the asker’s today', () => {
    expect(windowDays(today, { from: 0, days: 3 })).toEqual([
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
    ])
    expect(windowDays(today, ASK_WINDOWS.past).at(-1)).toBe('2026-12-20')
    expect(windowDays(today, ASK_WINDOWS.later)[0]).toBe('2027-01-05')
  })
})

describe('badgeLegend', () => {
  it('says which badge is the asker, the other person and shared, in badge order', () => {
    expect(badgeLegend(badges, DEON)).toEqual([
      { badge: 'ash', for: 'the other person in the household' },
      { badge: 'deon', for: 'the person asking' },
      { badge: 'us', for: 'both of you (shared)' },
    ])
    expect(badgeLegend(badges, ASH)[0]?.for).toBe('the person asking')
  })
})

describe('summariseWindow', () => {
  it('lists the next two weeks of both people’s plans, in the asker’s time zone', () => {
    const summary = summariseWindow(data, today, ASK_WINDOWS.upcoming, ZONE)
    expect(summary.from).toBe('2026-12-21')
    expect(summary.to).toBe('2027-01-04')
    expect(summary.plans).toEqual([
      { date: '2026-12-21', weekday: 'Mon', time: '7pm', title: 'Dinner', badge: 'us' },
      { date: '2026-12-23', weekday: 'Wed', time: '7pm', title: 'Dance practice', badge: 'deon' },
    ])
  })

  it('keeps notes, locations and ids out of what the AI sees', () => {
    const text = JSON.stringify(summariseWindow(data, today, ASK_WINDOWS.upcoming, ZONE))
    expect(text).not.toContain('private')
    expect(text).not.toContain('b-us')
    expect(text).not.toContain('e1')
  })

  it('covers the past 30 days and later plans in their own windows', () => {
    expect(summariseWindow(data, today, ASK_WINDOWS.past, ZONE).plans.map((p) => p.title)).toEqual([
      'Old lunch',
    ])
    expect(summariseWindow(data, today, ASK_WINDOWS.later, ZONE).plans.map((p) => p.title)).toEqual(
      ['Far trip'],
    )
  })
})

describe('calendar assistant source', () => {
  const source = createCalendarAssistantSource({ slug: 'calendar', name: 'Calendar' })

  it('offers three reads under its own slug', () => {
    expect(source.reads.map((read) => read.id)).toEqual([
      'calendar.upcoming',
      'calendar.later',
      'calendar.past',
    ])
    expect(source.reads[0]?.label).toBe('Calendar: next 2 weeks')
    expect(source.suggestions.length).toBeGreaterThan(0)
  })

  it('reads as the signed-in person, with the phone’s day', async () => {
    db.getViewer.mockResolvedValue({
      ok: true,
      value: { userId: DEON, householdId: 'h', client: {} },
    })
    db.listBadges.mockResolvedValue(badges)
    db.listEvents.mockResolvedValue(events)
    // 20 Dec 18:00 UTC is already 21 Dec in Singapore.
    const result = await source.reads[0]?.run({
      now: new Date('2026-12-20T18:00:00Z'),
      timeZone: ZONE,
    })
    expect(result).toMatchObject({
      today: '2026-12-21',
      plans: [{ title: 'Dinner' }, { title: 'Dance practice' }],
    })
  })

  it('throws when nobody is signed in, so Ask reports the read as failed', async () => {
    db.getViewer.mockResolvedValue({ ok: false, error: 'signed-out' })
    await expect(source.reads[0]?.run({ now: new Date(), timeZone: ZONE })).rejects.toThrow(
      'signed-out',
    )
  })
})
