// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { argsOf, createSupabaseFake } from '../../../../test/supabase-fake'
import { runCalendarSummary, sendCalendarTestSummary } from './calendar.summaries'

const deps = vi.hoisted(() => ({
  sender: vi.fn(),
  createWebPushSender: vi.fn(),
  getSignedInUserId: vi.fn(),
  admin: null as unknown,
  session: null as unknown,
}))
vi.mock('@/integrations/push/push', () => ({ createWebPushSender: deps.createWebPushSender }))
vi.mock('@/lib/auth/signed-in-user', () => ({ getSignedInUserId: deps.getSignedInUserId }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => deps.admin }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => deps.session }))

// 7:30 AM in Singapore on Tuesday 15 December.
const now = new Date('2026-12-14T23:30:00.000Z')
const phone = {
  id: 'p1',
  owner_id: 'deon',
  app_slug: 'calendar',
  endpoint: 'https://web.push.apple.com/abc',
  p256dh: 'key',
  auth: 'secret',
}
const dinner = {
  household_id: 'h1',
  id: 'e1',
  badge_id: 'b1',
  title: 'dinner',
  is_all_day: false,
  day_period: null,
  starts_at: '2026-12-15T11:00:00+00:00',
  ends_at: null,
  recurrence: null,
  recurs_until: null,
  skipped_dates: [],
  location: null,
  notes: null,
  link: null,
  created_by: null,
  created_at: '2026-12-01T00:00:00+00:00',
}

beforeEach(() => {
  deps.sender.mockReset().mockResolvedValue('sent')
  deps.createWebPushSender.mockReset().mockReturnValue(deps.sender)
  deps.getSignedInUserId.mockReset().mockResolvedValue('deon')
})

describe('runCalendarSummary', () => {
  it('turns down a summary it does not know', async () => {
    expect(await runCalendarSummary('monthly', now)).toEqual({ ok: false, error: 'unknown-kind' })
    expect(deps.createWebPushSender).not.toHaveBeenCalled()
  })

  it('sends nothing outside the hour a summary is due', async () => {
    deps.admin = createSupabaseFake({ 'core.user_app_prefs': { data: [] } }).client
    expect(await runCalendarSummary('due', new Date('2026-12-15T04:00:00Z'))).toEqual({
      ok: true,
      value: { households: 0, empty: 0, sent: 0, phones: 0, failed: 0 },
    })
  })

  it('does nothing when push is not set up', async () => {
    deps.createWebPushSender.mockReturnValue(null)
    expect(await runCalendarSummary('today', now)).toEqual({ ok: false, error: 'not-configured' })
  })

  it.each(['today', 'due'])("%s sends today's plans to each member's phones", async (asked) => {
    const fake = createSupabaseFake({
      'calendar.events': { data: [dinner] },
      'calendar.badges': {
        data: [
          {
            household_id: 'h1',
            id: 'b1',
            member_id: null,
            name: 'us',
            colour: '#ffdda2',
            position: 0,
          },
        ],
      },
      'core.household_members': { data: [{ household_id: 'h1', user_id: 'deon' }] },
      'core.user_app_prefs': { data: [] },
      'calendar.summary_sends': {},
      'core.push_subscriptions': { data: [phone] },
    })
    deps.admin = fake.client
    expect(await runCalendarSummary(asked, now)).toEqual({
      ok: true,
      value: { households: 1, empty: 0, sent: 1, phones: 1, failed: 0 },
    })
    expect(deps.sender).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'p1' }),
      expect.objectContaining({ title: 'Today: 1 plan', body: '7pm dinner (us)' }),
    )
    const sends = fake.queries.find((query) => query.table === 'summary_sends')
    expect(argsOf(sends, 'insert')).toEqual([
      { household_id: 'h1', user_id: 'deon', kind: 'today', for_date: '2026-12-15' },
    ])
    const phones = fake.queries.find((query) => query.table === 'push_subscriptions')
    expect(phones?.calls).toContainEqual({ method: 'eq', args: ['app_slug', 'calendar'] })
  })
})

describe('sendCalendarTestSummary', () => {
  it("sends the test to the signed-in person's phones with their own session", async () => {
    const fake = createSupabaseFake({ 'core.push_subscriptions': { data: [phone] } })
    deps.session = fake.client
    expect(await sendCalendarTestSummary()).toBe(true)
    expect(deps.sender).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ title: 'Calendar summaries are on' }),
    )
    expect(argsOf(fake.queries[0], 'eq')).toEqual(['owner_id', 'deon'])
  })

  it('reports false when no phone got it', async () => {
    deps.session = createSupabaseFake({ 'core.push_subscriptions': { data: [] } }).client
    expect(await sendCalendarTestSummary()).toBe(false)
  })

  it('reports false when push is not set up or nobody is signed in', async () => {
    deps.createWebPushSender.mockReturnValue(null)
    expect(await sendCalendarTestSummary()).toBe(false)
    deps.createWebPushSender.mockReturnValue(deps.sender)
    deps.getSignedInUserId.mockResolvedValue(null)
    expect(await sendCalendarTestSummary()).toBe(false)
  })
})
