// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createSupabaseFake } from '../../../../test/supabase-fake'
import { runFitnessRestAlerts, sendFitnessTestAlert } from './fitness.rest-alerts'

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

const now = new Date('2026-12-15T12:00:00.000Z')
const phone = {
  id: 'ph1',
  owner_id: 'deon',
  app_slug: 'fitness',
  endpoint: 'https://web.push.apple.com/abc',
  p256dh: 'key',
  auth: 'secret',
}

beforeEach(() => {
  deps.sender.mockReset().mockResolvedValue('sent')
  deps.createWebPushSender.mockReset().mockReturnValue(deps.sender)
  deps.getSignedInUserId.mockReset().mockResolvedValue('deon')
})

describe('runFitnessRestAlerts', () => {
  it('does nothing when push is not set up', async () => {
    deps.createWebPushSender.mockReturnValue(null)
    expect(await runFitnessRestAlerts(now)).toEqual({ ok: false, error: 'not-configured' })
  })

  it("sends a due alert to the lifter's Fitness phones and marks it sent", async () => {
    const fake = createSupabaseFake({
      'fitness.rest_alerts': (calls) =>
        calls.some((call) => call.method === 'update')
          ? { data: [{ id: 'a1' }] }
          : {
              data: [
                {
                  id: 'a1',
                  person_id: 'deon',
                  workout_id: 'w1',
                  exercise_name: 'Bench press',
                  due_at: '2026-12-15T11:59:55.000Z',
                },
              ],
            },
      'core.push_subscriptions': { data: [phone] },
    })
    deps.admin = fake.client
    expect(await runFitnessRestAlerts(now)).toEqual({
      ok: true,
      value: { due: 1, sent: 1, phones: 1 },
    })
    expect(deps.sender).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'ph1' }),
      expect.objectContaining({
        title: 'Rest over',
        body: 'Time for your next set of Bench press.',
      }),
    )
    const phones = fake.queries.find((query) => query.table === 'push_subscriptions')
    expect(phones?.calls).toContainEqual({ method: 'eq', args: ['app_slug', 'fitness'] })
  })
})

describe('sendFitnessTestAlert', () => {
  it("sends a test to the signed-in person's own phones", async () => {
    deps.session = createSupabaseFake({ 'core.push_subscriptions': { data: [phone] } }).client
    expect(await sendFitnessTestAlert()).toBe(true)
    expect(deps.sender).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ title: 'Rest alerts are on' }),
    )
  })

  it('says no when nobody is signed in or push is not set up', async () => {
    deps.getSignedInUserId.mockResolvedValue(null)
    expect(await sendFitnessTestAlert()).toBe(false)
  })
})
