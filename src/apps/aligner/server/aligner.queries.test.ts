import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createSupabaseFake } from '../../../../test/supabase-fake'
import { getSignedInAligner } from './aligner.queries'

const auth = vi.hoisted(() => ({ getSignedInUserId: vi.fn() }))
vi.mock('@/lib/auth/signed-in-user', () => auth)

const supabase = vi.hoisted(() => ({ createClient: vi.fn() }))
vi.mock('@/lib/supabase/server', () => supabase)

beforeEach(() => {
  auth.getSignedInUserId.mockReset()
  supabase.createClient.mockReset()
})

describe('getSignedInAligner', () => {
  it('refuses when nobody is signed in', async () => {
    auth.getSignedInUserId.mockResolvedValue(null)
    await expect(getSignedInAligner()).rejects.toThrow('not signed in')
    expect(supabase.createClient).not.toHaveBeenCalled()
  })

  it('refuses someone who is in no household', async () => {
    auth.getSignedInUserId.mockResolvedValue('u1')
    supabase.createClient.mockResolvedValue(
      createSupabaseFake({ 'core.household_members': { data: null } }).client,
    )
    await expect(getSignedInAligner()).rejects.toThrow('not in a household')
  })

  it("reads the signed-in wearer's treatment in their household", async () => {
    auth.getSignedInUserId.mockResolvedValue('u1')
    const fake = createSupabaseFake({
      'core.household_members': { data: { household_id: 'h1' } },
      'aligner.treatments': { data: null },
    })
    supabase.createClient.mockResolvedValue(fake.client)
    const app = await getSignedInAligner()
    expect(await app.getOverview()).toMatchObject({ treatment: null })
    const treatments = fake.queries.find((query) => query.table === 'treatments')
    expect(treatments?.calls).toContainEqual({ method: 'eq', args: ['household_id', 'h1'] })
    expect(treatments?.calls).toContainEqual({ method: 'eq', args: ['wearer_id', 'u1'] })
  })
})
