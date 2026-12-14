import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createSupabaseFake } from '../../../test/supabase-fake'
import { getSignedInPush } from './push.queries'

const auth = vi.hoisted(() => ({ getSignedInUserId: vi.fn() }))
vi.mock('@/lib/auth/signed-in-user', () => auth)

const supabase = vi.hoisted(() => ({ createClient: vi.fn() }))
vi.mock('@/lib/supabase/server', () => supabase)

beforeEach(() => {
  auth.getSignedInUserId.mockReset()
  supabase.createClient.mockReset()
})

describe('getSignedInPush', () => {
  it('refuses when nobody is signed in', async () => {
    auth.getSignedInUserId.mockResolvedValue(null)
    await expect(getSignedInPush()).rejects.toThrow('not signed in')
    expect(supabase.createClient).not.toHaveBeenCalled()
  })

  it('refuses someone who is in no household', async () => {
    auth.getSignedInUserId.mockResolvedValue('u1')
    supabase.createClient.mockResolvedValue(
      createSupabaseFake({ 'core.household_members': { data: null } }).client,
    )
    await expect(getSignedInPush()).rejects.toThrow('not in a household')
  })

  it("saves phones in the signed-in person's household", async () => {
    auth.getSignedInUserId.mockResolvedValue('u1')
    const fake = createSupabaseFake({
      'core.household_members': { data: { household_id: 'h1' } },
      'core.push_subscriptions': { data: null },
    })
    supabase.createClient.mockResolvedValue(fake.client)
    const app = await getSignedInPush()
    await app.save({
      appSlug: 'aligner',
      endpoint: 'https://web.push.apple.com/a',
      keys: { p256dh: 'p', auth: 'a' },
    })
    const insert = fake.queries.at(-1)?.calls.find((call) => call.method === 'insert')
    expect(insert?.args[0]).toMatchObject({ household_id: 'h1' })
  })
})
