// @vitest-environment node
import { expect, it, vi } from 'vitest'
import { readExchangeRates } from '@/integrations/exchange-rates/exchange-rates'
import { pinsServices } from './pins.services'

vi.mock('@/integrations/exchange-rates/exchange-rates', () => ({ readExchangeRates: vi.fn() }))

it('turns a price from abroad into SGD at today’s rate', async () => {
  vi.mocked(readExchangeRates).mockResolvedValue({ date: '2027-01-02', rates: { JPY: 116.5 } })
  expect(await pinsServices.toSgd(150_000, 'JPY')).toBe(1288)
})

it('has no answer when the rates are down or leave the currency out', async () => {
  vi.mocked(readExchangeRates).mockResolvedValue({ date: '2027-01-02', rates: {} })
  expect(await pinsServices.toSgd(100, 'XXX')).toBeNull()
  vi.mocked(readExchangeRates).mockRejectedValue(new Error('down'))
  expect(await pinsServices.toSgd(100, 'JPY')).toBeNull()
})
