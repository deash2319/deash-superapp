// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { argsOf, createSupabaseFake } from '../../../../test/supabase-fake'
import { testCard } from '../application/money-card.fixture'
import { cardRow } from '../infrastructure/money-card.mappers'
import { runMoneyCardReminders, sendMoneyTestReminder } from './money-card-reminders'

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

// 9:00 AM in Singapore on 15 March 2027, the card's bill day.
const now = new Date('2027-03-15T01:00:00.000Z')
const phone = (owner: string) => ({
  id: `phone-${owner}`,
  owner_id: owner,
  app_slug: 'money',
  endpoint: `https://web.push.apple.com/${owner}`,
  p256dh: 'key',
  auth: 'secret',
})

beforeEach(() => {
  deps.sender.mockReset().mockResolvedValue('sent')
  deps.createWebPushSender.mockReset().mockReturnValue(deps.sender)
  deps.getSignedInUserId.mockReset().mockResolvedValue('deon')
})

describe('runMoneyCardReminders', () => {
  it('does nothing when push is not set up', async () => {
    deps.createWebPushSender.mockReturnValue(null)
    expect(await runMoneyCardReminders(now)).toEqual({ ok: false, error: 'not-configured' })
  })

  it("reminds both of you on the card's day, each on their Money phones", async () => {
    const card = cardRow(
      testCard({ id: 'card-1', ownerId: 'deon', billCheckDay: 15, feeCheck: null, expiry: null }),
      {
        householdId: 'h1',
        userId: 'deon',
      },
    )
    const fake = createSupabaseFake({
      'core.user_app_prefs': { data: [] },
      'money.cards': { data: [card] },
      'money.card_checks': { data: [] },
      'core.household_members': {
        data: [
          { household_id: 'h1', user_id: 'deon' },
          { household_id: 'h1', user_id: 'ash' },
        ],
      },
      'core.profiles': {
        data: [
          { id: 'deon', display_name: 'Deon' },
          { id: 'ash', display_name: 'Ash' },
        ],
      },
      'money.card_reminder_sends': {},
      'core.push_subscriptions': (calls) => {
        const owner = calls.find((call) => call.method === 'eq' && call.args[0] === 'owner_id')
          ?.args[1]
        return { data: typeof owner === 'string' ? [phone(owner)] : [] }
      },
    })
    deps.admin = fake.client
    expect(await runMoneyCardReminders(now)).toEqual({
      ok: true,
      value: { people: 2, sent: 2, phones: 2, failed: 0 },
    })
    expect(deps.sender).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'phone-ash' }),
      expect.objectContaining({ body: "Deon's Everyday ·· 4242: check the March bill is paid." }),
    )
    const sends = fake.queries.filter((query) => query.table === 'card_reminder_sends')
    expect(sends.map((query) => argsOf(query, 'insert'))).toEqual([
      [
        expect.objectContaining({
          user_id: 'deon',
          card_id: 'card-1',
          kind: 'bill',
          period: '2027-03',
          round: 0,
          for_date: '2027-03-15',
        }),
      ],
      [expect.objectContaining({ user_id: 'ash', card_id: 'card-1', round: 0 })],
    ])
    const phones = fake.queries.find((query) => query.table === 'push_subscriptions')
    expect(phones?.calls).toContainEqual({ method: 'eq', args: ['app_slug', 'money'] })
  })
})

describe('sendMoneyTestReminder', () => {
  it("sends the test to the signed-in person's phones with their own session", async () => {
    const fake = createSupabaseFake({ 'core.push_subscriptions': { data: [phone('deon')] } })
    deps.session = fake.client
    expect(await sendMoneyTestReminder()).toBe(true)
    expect(deps.sender).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ title: 'Card reminders are on' }),
    )
  })

  it('reports false when no phone got it, push is not set up, or nobody is signed in', async () => {
    deps.session = createSupabaseFake({ 'core.push_subscriptions': { data: [] } }).client
    expect(await sendMoneyTestReminder()).toBe(false)
    deps.createWebPushSender.mockReturnValue(null)
    expect(await sendMoneyTestReminder()).toBe(false)
    deps.createWebPushSender.mockReturnValue(deps.sender)
    deps.getSignedInUserId.mockResolvedValue(null)
    expect(await sendMoneyTestReminder()).toBe(false)
  })
})
