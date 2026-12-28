// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { argsOf, createSupabaseFake } from '../../../../test/supabase-fake'
import { runAlignerReminders, sendAlignerTestReminder } from './aligner.reminders'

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

const now = new Date('2026-12-14T10:00:00.000Z')
const phone = {
  id: 'p1',
  owner_id: 'ashleigh',
  app_slug: 'aligner',
  endpoint: 'https://web.push.apple.com/abc',
  p256dh: 'key',
  auth: 'secret',
}

beforeEach(() => {
  deps.sender.mockReset().mockResolvedValue('sent')
  deps.createWebPushSender.mockReset().mockReturnValue(deps.sender)
  deps.getSignedInUserId.mockReset().mockResolvedValue('ashleigh')
})

describe('runAlignerReminders', () => {
  it('does nothing when push is not set up', async () => {
    deps.createWebPushSender.mockReturnValue(null)
    expect(await runAlignerReminders(now)).toEqual({ ok: false, error: 'not-configured' })
  })

  it("sends a due reminder to the wearer's aligner phones and marks it", async () => {
    const fake = createSupabaseFake({
      'aligner.out_breaks': (calls) =>
        calls.some((call) => call.method === 'update')
          ? { data: [{ id: 'b1' }] }
          : {
              data: [
                {
                  id: 'b1',
                  started_at: '2026-12-14T09:28:00.000Z',
                  reminded_30_at: null,
                  reminded_60_at: null,
                  treatments: { wearer_id: 'ashleigh' },
                },
              ],
            },
      'core.push_subscriptions': { data: [phone] },
    })
    deps.admin = fake.client
    expect(await runAlignerReminders(now)).toEqual({
      ok: true,
      value: { due: 1, sent: 1, phones: 1 },
    })
    expect(deps.sender).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'p1', endpoint: phone.endpoint }),
      expect.objectContaining({ title: 'Aligners out for 30 minutes' }),
    )
    const phones = fake.queries.find((query) => query.table === 'push_subscriptions')
    expect(phones?.calls).toContainEqual({ method: 'eq', args: ['owner_id', 'ashleigh'] })
    expect(phones?.calls).toContainEqual({ method: 'eq', args: ['app_slug', 'aligner'] })
  })
})

describe('sendAlignerTestReminder', () => {
  it("sends the test to the signed-in person's phones with their own session", async () => {
    const fake = createSupabaseFake({ 'core.push_subscriptions': { data: [phone] } })
    deps.session = fake.client
    expect(await sendAlignerTestReminder()).toBe(true)
    expect(deps.sender).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ title: 'Reminders are on' }),
    )
    expect(argsOf(fake.queries[0], 'eq')).toEqual(['owner_id', 'ashleigh'])
  })

  it('reports false when no phone got it', async () => {
    deps.session = createSupabaseFake({ 'core.push_subscriptions': { data: [] } }).client
    expect(await sendAlignerTestReminder()).toBe(false)
  })

  it('reports false when push is not set up or nobody is signed in', async () => {
    deps.createWebPushSender.mockReturnValue(null)
    expect(await sendAlignerTestReminder()).toBe(false)
    deps.createWebPushSender.mockReturnValue(deps.sender)
    deps.getSignedInUserId.mockResolvedValue(null)
    expect(await sendAlignerTestReminder()).toBe(false)
  })
})
