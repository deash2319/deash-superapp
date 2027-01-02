// @vitest-environment node
import { createClient } from '@supabase/supabase-js'
import { beforeEach, expect, it, vi } from 'vitest'
import { readConnectorViewer } from './connector-viewer'

const getClaims = vi.fn()
vi.mock('@supabase/supabase-js', () => ({ createClient: vi.fn(() => ({ auth: { getClaims } })) }))
vi.mock('@/lib/supabase/env', () => ({ supabaseEnv: () => ({ url: 'https://x.test', key: 'k' }) }))

const CLAIMS = {
  sub: '11111111-1111-4111-8111-111111111111',
  household_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  client_id: 'claude',
  role: 'authenticated',
}
const request = (authorization?: string) =>
  new Request('https://app.test/api/mcp', { headers: authorization ? { authorization } : {} })
const answer = (claims: object | null, error: Error | null = null) =>
  getClaims.mockResolvedValue({ data: claims && { claims }, error })

beforeEach(() => {
  getClaims.mockReset()
  vi.mocked(createClient).mockClear()
})

it('knows who a connector’s token is for, and acts with that token', async () => {
  answer(CLAIMS)
  expect(await readConnectorViewer(request('Bearer a.b.c'))).toMatchObject({
    userId: CLAIMS.sub,
    householdId: CLAIMS.household_id,
  })
  expect(getClaims.mock.calls[0]?.[0]).toBe('a.b.c')
  expect(vi.mocked(createClient).mock.calls[0]?.[2]?.global?.headers).toEqual({
    authorization: 'Bearer a.b.c',
  })
})

it('asks nothing when there is no token', async () => {
  expect(await readConnectorViewer(request())).toBeNull()
  expect(await readConnectorViewer(request('Basic abc'))).toBeNull()
  expect(getClaims).not.toHaveBeenCalled()
})

it('refuses a token that is wrong, or from our own sign-in', async () => {
  answer(null, new Error('bad signature'))
  expect(await readConnectorViewer(request('Bearer a.b.c'))).toBeNull()
  const { client_id, ...ours } = CLAIMS
  expect(client_id).toBeTruthy()
  answer(ours)
  expect(await readConnectorViewer(request('Bearer a.b.c'))).toBeNull()
})

it('refuses someone with no household', async () => {
  answer({ ...CLAIMS, household_id: undefined })
  expect(await readConnectorViewer(request('Bearer a.b.c'))).toBeNull()
})
