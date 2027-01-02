import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeSupabase } from '../infrastructure/money-supabase.fake'
import { getSignedInMoney, loadMoneyStart, moneyPeopleOf } from './money.queries'

const viewer = vi.hoisted(() => ({ getViewer: vi.fn() }))
vi.mock('@/lib/auth/viewer', () => viewer)
const zone = vi.hoisted(() => ({ getPhoneTimeZone: vi.fn() }))
vi.mock('@/lib/time-zone/phone-time-zone', () => zone)
const hub = vi.hoisted(() => ({ getHubContext: vi.fn() }))
vi.mock('@/lib/hub-context/hub-context.queries', () => hub)

const ME = 'user-me'
const PARTNER = 'user-partner'
const HOUSEHOLD = 'household-1'

const HUB = {
  userId: ME,
  householdId: HOUSEHOLD,
  members: [
    { id: PARTNER, name: 'Ash', colour: null, isYou: false },
    { id: ME, name: 'Deon', colour: null, isYou: true },
  ],
  themes: {},
  accents: {},
}

const row = (fields: Record<string, unknown>) => ({
  household_id: HOUSEHOLD,
  is_deleted: false,
  created_at: '2026-12-01T00:00:00Z',
  ...fields,
})

const signedIn = () => {
  const fake = createFakeSupabase({
    'money.categories': [
      row({
        id: 'c1',
        owner_id: ME,
        name: 'Food',
        icon: null,
        parent_id: null,
        monthly_budget_cents: null,
        position: 0,
        split_person_id: null,
        split_percent: null,
      }),
      row({
        id: 'c2',
        owner_id: null,
        name: 'Home',
        icon: null,
        parent_id: null,
        monthly_budget_cents: null,
        position: 0,
        split_person_id: null,
        split_percent: null,
      }),
    ],
    'money.transactions': [
      row({
        id: 't1',
        owner_id: ME,
        created_by: ME,
        spent_on: '2026-12-14',
        description: 'Kopi',
        amount_cents: 180,
        kind: 'spend',
        category_id: null,
        note: null,
        source: 'app',
        source_ref: null,
      }),
      row({
        id: 't2',
        owner_id: PARTNER,
        created_by: PARTNER,
        spent_on: '2026-12-14',
        description: 'Secret gift',
        amount_cents: 9000,
        kind: 'spend',
        category_id: null,
        note: null,
        source: 'app',
        source_ref: null,
      }),
    ],
  })
  viewer.getViewer.mockResolvedValue({
    ok: true,
    value: { client: fake.client, userId: ME, householdId: HOUSEHOLD },
  })
  return fake
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-15T16:30:00Z'))
  zone.getPhoneTimeZone.mockResolvedValue('Asia/Singapore')
  hub.getHubContext.mockResolvedValue(HUB)
})

describe('moneyPeopleOf', () => {
  it('names you and your partner from the hub’s members', () => {
    expect(moneyPeopleOf(HUB.members, ME)).toEqual({
      me: { id: ME, name: 'Deon' },
      partner: { id: PARTNER, name: 'Ash' },
    })
  })

  it('has no partner for someone alone, and still names you without a profile', () => {
    expect(moneyPeopleOf([], ME)).toEqual({ me: { id: ME, name: 'You' }, partner: null })
  })
})

describe('loadMoneyStart', () => {
  it('returns the first screen’s data for the phone’s month and day', async () => {
    signedIn()
    const start = await loadMoneyStart()
    // 16 Dec, 00:30 in Singapore while it is still 15 Dec on the server.
    expect(start?.today).toBe('2026-12-16T00:30:00')
    expect(start?.overview.month).toBe('2026-12')
    expect(start?.overview.people.partner).toEqual({ id: PARTNER, name: 'Ash' })
    expect(start?.overview.mineCategories.map((category) => category.name)).toEqual(['Food'])
  })

  it('never returns the partner’s Mine', async () => {
    signedIn()
    const start = await loadMoneyStart()
    expect(JSON.stringify(start)).not.toContain('Secret gift')
  })

  it('reads no household members, because the hub already knows them', async () => {
    const fake = signedIn()
    await loadMoneyStart()
    expect(fake.rows('core.household_members')).toEqual([])
    expect(fake.rows('core.profiles')).toEqual([])
  })

  it('returns null without a phone time zone', async () => {
    signedIn()
    zone.getPhoneTimeZone.mockResolvedValue(null)
    await expect(loadMoneyStart()).resolves.toBeNull()
  })

  it('returns null when signed out', async () => {
    viewer.getViewer.mockResolvedValue({ ok: false, error: 'signed-out' })
    await expect(loadMoneyStart()).resolves.toBeNull()
  })

  it('still opens, as You, when the names could not be read', async () => {
    signedIn()
    hub.getHubContext.mockResolvedValue(null)
    const start = await loadMoneyStart()
    expect(start?.overview.people.me.name).toBe('You')
    expect(start?.overview.mineCategories.map((category) => category.name)).toEqual(['Food'])
  })
})

describe('getSignedInMoney', () => {
  it('is null for someone signed out or in no household', async () => {
    viewer.getViewer.mockResolvedValue({ ok: false, error: 'no-household' })
    await expect(getSignedInMoney()).resolves.toBeNull()
  })
})
