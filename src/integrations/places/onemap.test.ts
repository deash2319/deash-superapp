// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const fetchMock = vi.fn<typeof fetch>()
const NOW = new Date('2027-01-02T10:00:00Z')
const inDays = (days: number) => String(NOW.getTime() / 1000 + days * 86_400)

beforeEach(() => {
  // The token is kept by the module, so each test takes a fresh one.
  vi.resetModules()
  vi.useFakeTimers({ toFake: ['Date'], now: NOW })
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('ONEMAP_EMAIL', 'a@b.c')
  vi.stubEnv('ONEMAP_PASSWORD', 'made-up')
  fetchMock.mockReset()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

const answer = (found: unknown[], expiry = inDays(3)) =>
  fetchMock.mockImplementation(async (url) =>
    Response.json(
      String(url).includes('getToken')
        ? { access_token: 'token', expiry_timestamp: expiry }
        : { found: found.length, results: found },
    ),
  )

const ROW = {
  ADDRESS: '66 KAMPONG BUGIS THE RIVER-HOUSE SINGAPORE 338987',
  POSTAL: '338987',
  LATITUDE: '1.306',
  LONGITUDE: '103.8661',
}

it('signs in once and reads addresses as we would write them', async () => {
  answer([ROW, { ...ROW, POSTAL: 'NIL', ADDRESS: 'KALLANG MRT' }, { odd: true }])
  const { searchOneMap } = await import('./onemap')
  expect(await searchOneMap('338987')).toEqual([
    {
      address: '66 Kampong Bugis The River-House',
      postalCode: '338987',
      latitude: 1.306,
      longitude: 103.8661,
    },
    { address: 'Kallang Mrt', postalCode: null, latitude: 1.306, longitude: 103.8661 },
  ])
  await searchOneMap('338987')
  const asked = fetchMock.mock.calls.map(([url]) => String(url))
  expect(asked.filter((url) => url.includes('getToken'))).toHaveLength(1)
  expect(fetchMock.mock.calls[1]?.[1]?.headers).toEqual({ authorization: 'Bearer token' })
})

it('signs in again when the token is about to end', async () => {
  answer([ROW], inDays(0.01))
  const { searchOneMap } = await import('./onemap')
  await searchOneMap('1')
  await searchOneMap('2')
  expect(fetchMock).toHaveBeenCalledTimes(4)
})

it('throws when it is refused, without saying the password', async () => {
  fetchMock.mockResolvedValue(new Response('no', { status: 401 }))
  const { searchOneMap } = await import('./onemap')
  await expect(searchOneMap('1')).rejects.toThrow('OneMap answered 401')
})

it('knows when there is no account', async () => {
  vi.stubEnv('ONEMAP_PASSWORD', '')
  const { hasOneMapAccount } = await import('./onemap')
  expect(hasOneMapAccount()).toBe(false)
})
