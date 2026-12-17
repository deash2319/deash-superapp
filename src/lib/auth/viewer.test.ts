import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getViewer } from './viewer'

const ME = '6f1c2a4e-8b3d-4c5e-9a7f-1b2c3d4e5f60'
const HOME = '5062c49e-df34-4b56-8637-164c55c954a7'
const OTHER_HOME = '7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d'

const env = vi.fn()
const getClaims = vi.fn()
const membership = vi.fn()

// A fake client: the claims, and a membership query that records each call.
const query = {
  schema: () => query,
  from: () => query,
  select: () => query,
  eq: () => query,
  order: () => query,
  limit: () => query,
  maybeSingle: () => membership(),
}
const client = { auth: { getClaims }, ...query }

vi.mock('@/lib/supabase/env', () => ({ supabaseEnv: () => env() }))
const calls: string[] = []
const connection = vi.fn(async () => {
  calls.push('connection')
})

vi.mock('next/server', () => ({ connection: () => connection() }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => {
    calls.push('createClient')
    return client
  },
}))

describe('getViewer', () => {
  beforeEach(() => {
    env.mockReturnValue({ url: 'http://localhost', key: 'key' })
    getClaims.mockResolvedValue({ data: { claims: { sub: ME, household_id: HOME } } })
    membership.mockReset()
    membership.mockResolvedValue({ data: { household_id: OTHER_HOME }, error: null })
  })

  it('marks the request as per person before starting the Supabase client', async () => {
    // The client reads the clock as it starts; without this, a prerendered page such as
    // Ask's past chats fails with "unstable value Date.now()" (seen in production 16 Dec 2026).
    calls.length = 0
    await getViewer()
    expect(calls.slice(0, 2)).toEqual(['connection', 'createClient'])
  })

  it('reads the household from the token without a query', async () => {
    const viewer = await getViewer()
    expect(viewer).toEqual({ ok: true, value: { userId: ME, householdId: HOME, client } })
    expect(membership).not.toHaveBeenCalled()
  })

  it('falls back to one membership query when the token has no household', async () => {
    getClaims.mockResolvedValue({ data: { claims: { sub: ME } } })
    const viewer = await getViewer()
    expect(viewer).toEqual({ ok: true, value: { userId: ME, householdId: OTHER_HOME, client } })
    expect(membership).toHaveBeenCalledTimes(1)
  })

  it('is signed-out without claims', async () => {
    getClaims.mockResolvedValue({ data: null })
    expect(await getViewer()).toEqual({ ok: false, error: 'signed-out' })
  })

  it('is signed-out when Supabase is not set up', async () => {
    env.mockReturnValue(null)
    expect(await getViewer()).toEqual({ ok: false, error: 'signed-out' })
  })

  it('is no-household when neither the token nor the table has one', async () => {
    getClaims.mockResolvedValue({ data: { claims: { sub: ME } } })
    membership.mockResolvedValue({ data: null, error: null })
    expect(await getViewer()).toEqual({ ok: false, error: 'no-household' })
  })

  it('rejects a household claim that is not a uuid', async () => {
    getClaims.mockResolvedValue({ data: { claims: { sub: ME, household_id: 'not-a-uuid' } } })
    const viewer = await getViewer()
    expect(viewer).toEqual({ ok: true, value: { userId: ME, householdId: OTHER_HOME, client } })
    expect(membership).toHaveBeenCalledTimes(1)
  })

  it('throws when the membership query fails', async () => {
    getClaims.mockResolvedValue({ data: { claims: { sub: ME } } })
    membership.mockResolvedValue({ data: null, error: { message: 'down', code: 'XX000' } })
    await expect(getViewer()).rejects.toThrow('viewer: find household')
  })
})
