import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getHubProfile } from './hub-profile'

const env = vi.fn()
const getClaims = vi.fn()
const rows = vi.fn()

vi.mock('@/lib/supabase/env', () => ({ supabaseEnv: () => env() }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getClaims },
    schema: () => ({ from: () => ({ select: () => ({ eq: rows }) }) }),
  }),
}))

vi.mock('next/server', () => ({ connection: async () => {} }))

const nobody = { name: null, partner: null }

describe('getHubProfile', () => {
  beforeEach(() => {
    env.mockReturnValue({ url: 'http://localhost', key: 'key' })
    getClaims.mockResolvedValue({ data: { claims: { sub: 'me' } } })
    rows.mockResolvedValue({
      data: [
        { id: 'them', display_name: 'Ash' },
        { id: 'me', display_name: 'Deon' },
      ],
      error: null,
    })
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => vi.restoreAllMocks())

  it('tells the signed-in person apart from their partner', async () => {
    expect(await getHubProfile()).toEqual({ name: 'Deon', partner: 'Ash' })
  })

  it('returns no names when the query fails, so the home screen still loads', async () => {
    rows.mockResolvedValue({ data: null, error: { code: 'PGRST106' } })

    expect(await getHubProfile()).toEqual(nobody)
  })

  it('returns no names when the rows are not what was expected', async () => {
    rows.mockResolvedValue({ data: [{ id: 'me' }], error: null })

    expect(await getHubProfile()).toEqual(nobody)
  })

  it('returns no names before Supabase is set up', async () => {
    env.mockReturnValue(null)

    expect(await getHubProfile()).toEqual(nobody)
  })
})
