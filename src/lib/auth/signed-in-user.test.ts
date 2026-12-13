import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getSignedInUserId } from './signed-in-user'

const env = vi.fn()
const getClaims = vi.fn()

vi.mock('@/lib/supabase/env', () => ({ supabaseEnv: () => env() }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getClaims } }) }))

describe('getSignedInUserId', () => {
  beforeEach(() => {
    env.mockReturnValue({ url: 'http://localhost', key: 'key' })
    getClaims.mockResolvedValue({ data: { claims: { sub: 'me' } } })
  })

  it('returns the id from the session', async () => {
    expect(await getSignedInUserId()).toBe('me')
  })

  it('returns null when nobody is signed in', async () => {
    getClaims.mockResolvedValue({ data: null })
    expect(await getSignedInUserId()).toBeNull()
  })

  it('returns null when Supabase is not set up', async () => {
    env.mockReturnValue(null)
    expect(await getSignedInUserId()).toBeNull()
  })
})
