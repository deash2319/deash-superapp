// @vitest-environment node
import { beforeEach, expect, it, vi } from 'vitest'
import { searchNominatim } from './nominatim'
import { hasOneMapAccount, searchOneMap } from './onemap'
import { findAddress } from './places'

vi.mock('./nominatim', () => ({ searchNominatim: vi.fn() }))
vi.mock('./onemap', () => ({ hasOneMapAccount: vi.fn(), searchOneMap: vi.fn() }))

const HERE = { address: 'Here', postalCode: null, latitude: 1, longitude: 2 }
const THERE = { ...HERE, address: 'There' }
beforeEach(() => {
  vi.mocked(hasOneMapAccount).mockReturnValue(true)
  vi.mocked(searchOneMap).mockReset().mockResolvedValue([HERE])
  vi.mocked(searchNominatim).mockReset().mockResolvedValue([THERE])
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

it('asks OneMap at home and OpenStreetMap abroad', async () => {
  expect(await findAddress({ country: 'SG', words: 'a' })).toEqual({ ok: true, value: [HERE] })
  expect(searchNominatim).not.toHaveBeenCalled()
  expect(await findAddress({ country: 'JP', words: 'a' })).toEqual({ ok: true, value: [THERE] })
  expect(searchOneMap).toHaveBeenCalledTimes(1)
})

it('falls back to OpenStreetMap when OneMap is down, empty or not set up', async () => {
  const there = { ok: true, value: [THERE] }
  vi.mocked(searchOneMap).mockRejectedValueOnce(new Error('down'))
  expect(await findAddress({ country: 'SG', words: 'a' })).toEqual(there)
  vi.mocked(searchOneMap).mockResolvedValueOnce([])
  expect(await findAddress({ country: 'SG', words: 'a' })).toEqual(there)
  vi.mocked(hasOneMapAccount).mockReturnValue(false)
  expect(await findAddress({ country: 'SG', words: 'a' })).toEqual(there)
})

it('says it failed when neither answers', async () => {
  vi.mocked(searchNominatim).mockRejectedValue(new Error('down'))
  expect(await findAddress({ country: 'JP', words: 'a' })).toEqual({ ok: false, error: 'failed' })
})
