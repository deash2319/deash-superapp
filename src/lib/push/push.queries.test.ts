import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createSupabaseFake } from '../../../test/supabase-fake'
import { getSignedInPush } from './push.queries'

const viewer = vi.hoisted(() => ({ getViewer: vi.fn() }))
vi.mock('@/lib/auth/viewer', () => viewer)

const signedOut = { ok: false, error: 'signed-out' } as const
const noHousehold = { ok: false, error: 'no-household' } as const
const signedInAs = (client: unknown) =>
  ({ ok: true, value: { userId: 'u1', householdId: 'h1', client } }) as const

beforeEach(() => {
  viewer.getViewer.mockReset()
})

describe('getSignedInPush', () => {
  it('refuses when nobody is signed in', async () => {
    viewer.getViewer.mockResolvedValue(signedOut)
    await expect(getSignedInPush()).rejects.toThrow('not signed in')
  })

  it('refuses someone who is in no household', async () => {
    viewer.getViewer.mockResolvedValue(noHousehold)
    await expect(getSignedInPush()).rejects.toThrow('not in a household')
  })

  it("saves phones in the signed-in person's household", async () => {
    const fake = createSupabaseFake({
      'core.push_subscriptions': { data: null },
    })
    viewer.getViewer.mockResolvedValue(signedInAs(fake.client))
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
