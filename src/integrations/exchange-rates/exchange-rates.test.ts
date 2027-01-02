import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readExchangeRates } from './exchange-rates'

vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ cacheLife: vi.fn() }))

const answer = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
const fetched = vi.fn<typeof fetch>()

beforeEach(() => void vi.stubGlobal('fetch', fetched.mockReset()))
afterEach(() => void vi.unstubAllGlobals())

describe('readExchangeRates', () => {
  it('asks for the currencies by code and nothing else', async () => {
    fetched.mockResolvedValue(
      answer([{ date: '2027-01-02', base: 'SGD', quote: 'JPY', rate: 124.91 }]),
    )
    await readExchangeRates('SGD', ['JPY', 'MYR'], '2027-01-02')
    const [url, init] = fetched.mock.calls[0] ?? []
    expect(String(url)).toBe('https://api.frankfurter.dev/v2/rates?base=SGD&quotes=JPY%2CMYR')
    expect(init).not.toHaveProperty('body')
    expect(init).not.toHaveProperty('headers')
  })

  it('gives each rate and the newest day among them', async () => {
    fetched.mockResolvedValue(
      answer([
        { date: '2026-12-31', base: 'SGD', quote: 'MYR', rate: 3.2 },
        { date: '2027-01-02', base: 'SGD', quote: 'JPY', rate: 124.91 },
        { date: '2027-01-03', base: 'EUR', quote: 'JPY', rate: 170 },
        { date: '2027-01-03', base: 'SGD', quote: 'XAU', rate: 1 },
      ]),
    )
    expect(await readExchangeRates('SGD', ['JPY', 'MYR'], '2027-01-02')).toEqual({
      date: '2027-01-02',
      rates: { JPY: 124.91, MYR: 3.2 },
    })
  })

  it.each([
    ['it is down', answer({}, 503)],
    ['it says something else', answer({ rates: { JPY: 1 } })],
    ['a rate makes no sense', answer([{ date: '2027-01-02', base: 'SGD', quote: 'JPY', rate: 0 }])],
    ['there are none', answer([])],
  ])('logs and throws when %s', async (_, response) => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    fetched.mockResolvedValue(response)
    await expect(readExchangeRates('SGD', ['JPY'], '2027-01-02')).rejects.toThrow()
    expect(logged).toHaveBeenCalledOnce()
    logged.mockRestore()
  })
})
