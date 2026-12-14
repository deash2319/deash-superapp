import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createSupabaseFake } from '../../../test/supabase-fake'
import { getSignedInFeedback } from './feedback.queries'

const auth = vi.hoisted(() => ({ getSignedInUserId: vi.fn() }))
vi.mock('@/lib/auth/signed-in-user', () => auth)

const supabase = vi.hoisted(() => ({ createClient: vi.fn() }))
vi.mock('@/lib/supabase/server', () => supabase)

beforeEach(() => {
  auth.getSignedInUserId.mockReset()
  supabase.createClient.mockReset()
})

describe('getSignedInFeedback', () => {
  it('refuses when nobody is signed in', async () => {
    auth.getSignedInUserId.mockResolvedValue(null)
    await expect(getSignedInFeedback()).rejects.toThrow('not signed in')
    expect(supabase.createClient).not.toHaveBeenCalled()
  })

  it('refuses someone who is in no household', async () => {
    auth.getSignedInUserId.mockResolvedValue('u1')
    supabase.createClient.mockResolvedValue(
      createSupabaseFake({ 'core.household_members': { data: null } }).client,
    )
    await expect(getSignedInFeedback()).rejects.toThrow('not in a household')
  })

  it("reads every note of the signed-in person's household", async () => {
    auth.getSignedInUserId.mockResolvedValue('u1')
    const fake = createSupabaseFake({
      'core.household_members': { data: { household_id: 'h1' } },
      'core.feedback': { data: [] },
      'core.profiles': { data: [] },
    })
    supabase.createClient.mockResolvedValue(fake.client)
    const app = await getSignedInFeedback()
    expect(await app.list()).toEqual([])
    const notes = fake.queries.find((query) => query.table === 'feedback')
    expect(notes?.calls).toContainEqual({ method: 'eq', args: ['household_id', 'h1'] })
    // Every member's notes: nothing filters by who wrote them.
    expect(notes?.calls.map((call) => call.args[0])).not.toContain('created_by')
  })
})
