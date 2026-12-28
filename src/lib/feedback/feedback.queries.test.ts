import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createSupabaseFake } from '../../../test/supabase-fake'
import { getSignedInFeedback } from './feedback.queries'

const viewer = vi.hoisted(() => ({ getViewer: vi.fn() }))
vi.mock('@/lib/auth/viewer', () => viewer)

const signedOut = { ok: false, error: 'signed-out' } as const
const noHousehold = { ok: false, error: 'no-household' } as const
const signedInAs = (client: unknown) =>
  ({ ok: true, value: { userId: 'u1', householdId: 'h1', client } }) as const

beforeEach(() => {
  viewer.getViewer.mockReset()
})

describe('getSignedInFeedback', () => {
  it('refuses when nobody is signed in', async () => {
    viewer.getViewer.mockResolvedValue(signedOut)
    await expect(getSignedInFeedback()).rejects.toThrow('not signed in')
  })

  it('refuses someone who is in no household', async () => {
    viewer.getViewer.mockResolvedValue(noHousehold)
    await expect(getSignedInFeedback()).rejects.toThrow('not in a household')
  })

  it("reads every note of the signed-in person's household", async () => {
    const fake = createSupabaseFake({
      'core.feedback': { data: [] },
      'core.profiles': { data: [] },
    })
    viewer.getViewer.mockResolvedValue(signedInAs(fake.client))
    const app = await getSignedInFeedback()
    expect(await app.list()).toEqual([])
    const notes = fake.queries.find((query) => query.table === 'feedback')
    expect(notes?.calls).toContainEqual({ method: 'eq', args: ['household_id', 'h1'] })
    // Every member's notes: nothing filters by who wrote them.
    expect(notes?.calls.map((call) => call.args[0])).not.toContain('created_by')
  })
})
