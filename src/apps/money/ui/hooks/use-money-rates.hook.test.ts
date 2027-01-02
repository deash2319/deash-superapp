import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  LAST_CURRENCY_KEY,
  RATES_KEY,
  useLoadMoneyRates,
  useMoneyRates,
} from './use-money-rates.hook'

const rates = { date: '2027-01-02', perSgd: { JPY: 125 } }
const older = { date: '2026-12-30', perSgd: { JPY: 120 } }
const fetched = vi.fn<typeof fetch>()
const answer = (body: unknown) => new Response(JSON.stringify(body))

const setup = (isOn = true) =>
  renderHook(() => {
    useLoadMoneyRates('2027-01-02', isOn)
    return useMoneyRates()
  })

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal('fetch', fetched.mockReset().mockResolvedValue(answer(rates)))
})
afterEach(() => void vi.unstubAllGlobals())

describe('the rates on the phone', () => {
  it('are read once a day when Money opens, and kept', async () => {
    const first = setup()
    await waitFor(() => expect(first.result.current.rates).toEqual(rates))
    const again = setup()
    expect(again.result.current.rates).toEqual(rates)
    expect(fetched).toHaveBeenCalledExactlyOnceWith('/api/money/rates', expect.anything())
  })

  it('stay the last ones without a signal, until it is back', async () => {
    localStorage.setItem(RATES_KEY, JSON.stringify({ readOn: '2026-12-31', rates: older }))
    fetched.mockRejectedValueOnce(new TypeError('offline'))
    const { result } = setup()
    await act(async () => {})
    expect(result.current.rates).toEqual(older)
    act(() => void window.dispatchEvent(new Event('online')))
    await waitFor(() => expect(result.current.rates).toEqual(rates))
  })

  it('stay the last ones when there are none today, or the answer is a sign-in page', async () => {
    localStorage.setItem(RATES_KEY, JSON.stringify({ readOn: '2026-12-31', rates: older }))
    fetched.mockResolvedValueOnce(answer(null)).mockResolvedValueOnce(new Response('<html>'))
    const { result } = setup()
    await act(async () => {})
    act(() => void window.dispatchEvent(new Event('online')))
    await act(async () => {})
    expect(fetched).toHaveBeenCalledTimes(2)
    expect(result.current.rates).toEqual(older)
  })

  it('are none on a new phone, when what is kept cannot be read, and for sample data', async () => {
    localStorage.setItem(RATES_KEY, 'not json')
    const { result } = setup(false)
    await act(async () => {})
    expect(result.current.rates).toBeNull()
    expect(fetched).not.toHaveBeenCalled()
  })
})

describe('the currency used last', () => {
  it('is ours to begin with, and remembered', () => {
    const { result } = setup(false)
    expect(result.current.lastUsed).toBe('SGD')
    act(() => result.current.remember('JPY'))
    expect(result.current.lastUsed).toBe('JPY')
    expect(localStorage.getItem(LAST_CURRENCY_KEY)).toBe('JPY')
  })
})
