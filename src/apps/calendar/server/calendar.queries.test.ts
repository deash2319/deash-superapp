import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createCalendarSupabaseFake, didCall } from '../infrastructure/calendar-supabase.fake'
import { DEFAULT_VIEW_SETTINGS } from '../domain/calendar-view-settings.entity'
import { loadCalendarStart } from './calendar.queries'

const viewer = vi.hoisted(() => ({ getViewer: vi.fn() }))
vi.mock('@/lib/auth/viewer', () => viewer)
const zone = vi.hoisted(() => ({ getPhoneTimeZone: vi.fn() }))
vi.mock('@/lib/time-zone/phone-time-zone', () => zone)
const hub = vi.hoisted(() => ({ getHubContext: vi.fn() }))
vi.mock('@/lib/hub-context/hub-context.queries', () => hub)

const BADGES = [
  { id: 'b1', member_id: 'u1', name: 'deon', colour: '#5B5FEF', position: 0 },
  { id: 'b2', member_id: null, name: 'us', colour: '#ffdda2', position: 1 },
]

const HUB = {
  userId: 'u1',
  householdId: 'h1',
  members: [
    { id: 'u1', name: 'Deon', colour: null, isYou: true },
    { id: 'u2', name: 'Ash', colour: null, isYou: false },
  ],
  themes: {},
  accents: {},
}

const signedInWith = (badges: unknown[]) => {
  const fake = createCalendarSupabaseFake({
    'calendar.badges': { data: badges },
    'calendar.events': { data: [] },
    'calendar.event_seen': { data: [] },
  })
  viewer.getViewer.mockResolvedValue({
    ok: true,
    value: { client: fake.client, userId: 'u1', householdId: 'h1' },
  })
  return fake
}

const readMembers = (queries: { table: string }[]) =>
  queries.some((query) => ['household_members', 'profiles'].includes(query.table))

beforeEach(() => {
  vi.clearAllMocks()
  zone.getPhoneTimeZone.mockResolvedValue('Asia/Singapore')
  hub.getHubContext.mockResolvedValue(HUB)
})

describe('loadCalendarStart', () => {
  it('returns the first screen’s data, writing nothing for an existing calendar', async () => {
    const { queries } = signedInWith(BADGES)
    await expect(loadCalendarStart()).resolves.toEqual({
      userId: 'u1',
      badges: [
        { id: 'b1', memberId: 'u1', name: 'deon', colour: '#5B5FEF', position: 0 },
        { id: 'b2', memberId: null, name: 'us', colour: '#ffdda2', position: 1 },
      ],
      events: [],
      seenEventIds: [],
      viewSettings: DEFAULT_VIEW_SETTINGS,
    })
    expect(queries.some((query) => didCall(query, 'insert'))).toBe(false)
    expect(readMembers(queries)).toBe(false)
  })

  it('sets up a new household’s badges from the hub’s members, without reading the member tables', async () => {
    const { queries } = signedInWith([])
    await loadCalendarStart()
    const inserts = queries.filter((query) => didCall(query, 'insert'))
    expect(inserts).toHaveLength(3)
    expect(readMembers(queries)).toBe(false)
  })

  it('returns null without a phone time zone', async () => {
    signedInWith(BADGES)
    zone.getPhoneTimeZone.mockResolvedValue(null)
    await expect(loadCalendarStart()).resolves.toBeNull()
  })

  it('returns null when signed out or in no household', async () => {
    viewer.getViewer.mockResolvedValue({ ok: false, error: 'signed-out' })
    await expect(loadCalendarStart()).resolves.toBeNull()
    viewer.getViewer.mockResolvedValue({ ok: false, error: 'no-household' })
    await expect(loadCalendarStart()).resolves.toBeNull()
  })
})
