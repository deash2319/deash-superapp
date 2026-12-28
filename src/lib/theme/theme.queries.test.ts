import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createSupabaseFake } from '../../../test/supabase-fake'
import { getSignedInTheme } from './theme.queries'

const viewer = vi.hoisted(() => ({ getViewer: vi.fn() }))
vi.mock('@/lib/auth/viewer', () => viewer)

const signedOut = { ok: false, error: 'signed-out' } as const
const noHousehold = { ok: false, error: 'no-household' } as const
const signedInAs = (client: unknown) =>
  ({ ok: true, value: { userId: 'u1', householdId: 'h1', client } }) as const

beforeEach(() => {
  viewer.getViewer.mockReset()
})

describe('getSignedInTheme', () => {
  it('gives nothing when nobody is signed in', async () => {
    viewer.getViewer.mockResolvedValue(signedOut)
    expect(await getSignedInTheme()).toBeNull()
  })

  it('gives nothing to someone in no household', async () => {
    viewer.getViewer.mockResolvedValue(noHousehold)
    expect(await getSignedInTheme()).toBeNull()
  })

  it("saves choices in the signed-in person's household", async () => {
    const fake = createSupabaseFake({
      'core.user_app_prefs': (calls) =>
        calls.some((call) => call.method === 'select') ? { data: null } : {},
    })
    viewer.getViewer.mockResolvedValue(signedInAs(fake.client))
    const app = await getSignedInTheme()
    await app?.save('aligner', 'dark')
    const insert = fake.queries.at(-1)?.calls.find((call) => call.method === 'insert')
    expect(insert?.args[0]).toEqual({ household_id: 'h1', app_slug: 'aligner', theme: 'dark' })
    expect(fake.queries.map((query) => query.table)).not.toContain('household_members')
  })
})
