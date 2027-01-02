// @vitest-environment node
import { expect, it, vi } from 'vitest'
import { GET } from './route'

const loadMoneyRates = vi.hoisted(() => vi.fn())
vi.mock('@/apps/money', () => ({ loadMoneyRates }))

it('answers with the rates, or with null and no error', async () => {
  const rates = { date: '2027-01-02', perSgd: { JPY: 124.91 } }
  loadMoneyRates.mockResolvedValueOnce(rates).mockResolvedValueOnce(null)
  expect(await (await GET()).json()).toEqual(rates)
  const none = await GET()
  expect(none.status).toBe(200)
  expect(await none.json()).toBeNull()
})
