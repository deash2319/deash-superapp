// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { loadMoneyRates } from './money-rates'

const deps = vi.hoisted(() => ({ readExchangeRates: vi.fn(), getViewer: vi.fn() }))
vi.mock('@/integrations/exchange-rates/exchange-rates', () => ({
  readExchangeRates: deps.readExchangeRates,
}))
vi.mock('@/lib/auth/viewer', () => ({ getViewer: deps.getViewer }))

const now = new Date('2027-01-02T09:00:00Z')

beforeEach(() => {
  deps.getViewer.mockReset().mockResolvedValue({ ok: true })
  deps.readExchangeRates.mockReset()
})

describe('loadMoneyRates', () => {
  it("gives the day's rates for one Singapore dollar", async () => {
    deps.readExchangeRates.mockResolvedValue({ date: '2027-01-01', rates: { JPY: 124.910000001 } })
    expect(await loadMoneyRates(now)).toEqual({ date: '2027-01-01', perSgd: { JPY: 124.91 } })
    expect(deps.readExchangeRates).toHaveBeenCalledExactlyOnceWith(
      'SGD',
      expect.arrayContaining(['JPY', 'VND']),
      '2027-01-02',
    )
  })

  it('gives nothing when nobody is signed in', async () => {
    deps.getViewer.mockResolvedValue({ ok: false, error: 'signed-out' })
    expect(await loadMoneyRates(now)).toBeNull()
    expect(deps.readExchangeRates).not.toHaveBeenCalled()
  })

  it('gives nothing when the service does not answer', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    deps.readExchangeRates.mockRejectedValue(new Error('status 503'))
    expect(await loadMoneyRates(now)).toBeNull()
    expect(logged).toHaveBeenCalledOnce()
    logged.mockRestore()
  })
})
