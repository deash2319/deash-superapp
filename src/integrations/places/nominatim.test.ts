// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const fetchMock = vi.fn<typeof fetch>()
beforeEach(() => {
  vi.resetModules()
  vi.useFakeTimers()
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockReset()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const ROW = {
  lat: '37.5446',
  lon: '127.0557',
  display_name: '1 Example-gil, Seoul',
  address: { postcode: '04780' },
}

it('asks in one country, saying who we are', async () => {
  fetchMock.mockImplementation(async () => Response.json([ROW]))
  const { searchNominatim } = await import('./nominatim')
  expect(await searchNominatim('KR', 'Snow Peach, Seoul')).toEqual([
    {
      address: '1 Example-gil, Seoul',
      postalCode: '04780',
      latitude: 37.5446,
      longitude: 127.0557,
    },
  ])
  const [url, init] = fetchMock.mock.calls[0] ?? []
  expect(String(url)).toContain('countrycodes=kr')
  expect(JSON.stringify(init?.headers)).toContain('deash-superapp')
})

it('asks one at a time, a second apart, even after a failure', async () => {
  fetchMock.mockResolvedValueOnce(new Response('', { status: 503 }))
  fetchMock.mockImplementation(async () => Response.json([]))
  const { searchNominatim } = await import('./nominatim')
  const first = searchNominatim('KR', 'a').catch((error: Error) => error.message)
  const second = searchNominatim('KR', 'b')
  expect(await first).toBe('Nominatim answered 503')
  await vi.advanceTimersByTimeAsync(900)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(300)
  expect(await second).toEqual([])
  expect(fetchMock).toHaveBeenCalledTimes(2)
})
