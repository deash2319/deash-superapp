// @vitest-environment node
import { beforeEach, expect, it, vi } from 'vitest'
import { readConsentRequest, settleConsent } from './connector-consent'

const oauth = {
  getAuthorizationDetails: vi.fn(),
  approveAuthorization: vi.fn(),
  denyAuthorization: vi.fn(),
}
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { oauth } }) }))

const BACK = 'https://claude.ai/api/mcp/auth_callback'
const details = (redirect_uri = BACK) => ({
  data: {
    authorization_id: 'a1',
    redirect_uri,
    client: { name: 'Claude' },
    user: { id: 'u', email: 'me@test.local' },
    scope: 'email',
  },
  error: null,
})

beforeEach(() => {
  oauth.getAuthorizationDetails.mockReset().mockResolvedValue(details())
  oauth.approveAuthorization
    .mockReset()
    .mockResolvedValue({ data: { redirect_url: `${BACK}?code=1` }, error: null })
  oauth.denyAuthorization
    .mockReset()
    .mockResolvedValue({ data: { redirect_url: `${BACK}?error=access_denied` }, error: null })
})

it('asks when Claude is the one asking', async () => {
  expect(await readConsentRequest('a1')).toEqual({
    kind: 'ask',
    id: 'a1',
    clientName: 'Claude',
    email: 'me@test.local',
  })
})

it('goes straight back when it was allowed before', async () => {
  oauth.getAuthorizationDetails.mockResolvedValue({
    data: { redirect_url: `${BACK}?code=1` },
    error: null,
  })
  expect(await readConsentRequest('a1')).toEqual({
    kind: 'settled',
    redirectTo: `${BACK}?code=1`,
  })
})

it('refuses any other address, and never approves it', async () => {
  oauth.getAuthorizationDetails.mockResolvedValue(details('https://evil.test/cb'))
  expect(await readConsentRequest('a1')).toEqual({ kind: 'refused' })
  expect(await settleConsent('a1', true)).toBeNull()
  expect(oauth.approveAuthorization).not.toHaveBeenCalled()
  oauth.getAuthorizationDetails.mockResolvedValue({
    data: { redirect_url: 'https://evil.test/cb?code=1' },
    error: null,
  })
  expect(await readConsentRequest('a1')).toEqual({ kind: 'refused' })
})

it('allows or refuses, and says where to go back to', async () => {
  expect(await settleConsent('a1', true)).toBe(`${BACK}?code=1`)
  expect(oauth.denyAuthorization).not.toHaveBeenCalled()
  expect(await settleConsent('a1', false)).toBe(`${BACK}?error=access_denied`)
})

it('refuses a request that has run out', async () => {
  oauth.getAuthorizationDetails.mockResolvedValue({ data: null, error: new Error('expired') })
  expect(await readConsentRequest('old')).toEqual({ kind: 'refused' })
})
