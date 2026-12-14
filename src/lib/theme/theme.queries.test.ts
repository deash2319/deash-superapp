import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createSupabaseFake } from '../../../test/supabase-fake'
import { getSignedInTheme } from './theme.queries'

const auth = vi.hoisted(() => ({ getSignedInUserId: vi.fn() }))
vi.mock('@/lib/auth/signed-in-user', () => auth)

const supabase = vi.hoisted(() => ({ createClient: vi.fn() }))
vi.mock('@/lib/supabase/server', () => supabase)

beforeEach(() => {
  auth.getSignedInUserId.mockReset()
  supabase.createClient.mockReset()
})

describe('getSignedInTheme', () => {
  it('gives nothing when nobody is signed in', async () => {
    auth.getSignedInUserId.mockResolvedValue(null)
    expect(await getSignedInTheme()).toBeNull()
    expect(supabase.createClient).not.toHaveBeenCalled()
  })

  it('gives nothing to someone in no household', async () => {
    auth.getSignedInUserId.mockResolvedValue('u1')
    supabase.createClient.mockResolvedValue(
      createSupabaseFake({ 'core.household_members': { data: null } }).client,
    )
    expect(await getSignedInTheme()).toBeNull()
  })

  it("saves choices in the signed-in person's household", async () => {
    auth.getSignedInUserId.mockResolvedValue('u1')
    const fake = createSupabaseFake({
      'core.household_members': { data: { household_id: 'h1' } },
      'core.user_app_prefs': (calls) =>
        calls.some((call) => call.method === 'select') ? { data: null } : {},
    })
    supabase.createClient.mockResolvedValue(fake.client)
    const app = await getSignedInTheme()
    await app?.save('aligner', 'dark')
    const insert = fake.queries.at(-1)?.calls.find((call) => call.method === 'insert')
    expect(insert?.args[0]).toEqual({ household_id: 'h1', app_slug: 'aligner', theme: 'dark' })
  })
})
