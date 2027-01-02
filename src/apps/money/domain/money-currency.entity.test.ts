import { describe, expect, it } from 'vitest'
import {
  CURRENCY_CODES,
  dailyRatesSchema,
  formatOverseas,
  OVERSEAS_CODES,
  overseasAmountSchema,
  sgdCentsAt,
  toSmallestUnits,
  unitsToInput,
} from './money-currency.entity'

describe('the currencies', () => {
  it('are the fourteen of the design, and only ours is not overseas', () => {
    expect(CURRENCY_CODES.join(', ')).toBe(
      'SGD, JPY, MYR, USD, EUR, GBP, KRW, THB, TWD, HKD, AUD, IDR, CNY, VND',
    )
    expect(OVERSEAS_CODES).toEqual(CURRENCY_CODES.slice(1))
  })
})

describe('toSmallestUnits', () => {
  it.each([
    ['3,200', 'JPY', 3200],
    ['3200.', 'JPY', 3200],
    ['3200.00', 'JPY', 3200],
    ['3200.5', 'JPY', null],
    ['12.5', 'MYR', 1250],
    ['.05', 'USD', 5],
    ['12.345', 'USD', null],
    ['90 000', 'VND', 90_000],
    ['', 'JPY', null],
    ['.', 'USD', null],
    ['-5', 'USD', null],
    ['99999999999999999', 'JPY', null],
  ] as const)('reads %s in %s as %s', (typed, currency, units) => {
    expect(toSmallestUnits(typed, currency)).toBe(units)
  })
})

describe('showing an amount', () => {
  it('has the decimals of its currency', () => {
    expect(formatOverseas({ currency: 'JPY', amount: 3200 })).toBe('JPY 3,200')
    expect(formatOverseas({ currency: 'MYR', amount: 125_050 })).toBe('MYR 1,250.50')
    expect(unitsToInput(3200, 'JPY')).toBe('3200')
    expect(unitsToInput(1250, 'MYR')).toBe('12.50')
  })
})

describe('sgdCentsAt', () => {
  it('gives whole cents, at so much of the currency for one dollar', () => {
    expect(sgdCentsAt({ currency: 'JPY', amount: 3200 }, 116.36)).toBe(2750)
    expect(sgdCentsAt({ currency: 'USD', amount: 1000 }, 0.76801)).toBe(1302)
    expect(sgdCentsAt({ currency: 'VND', amount: 1 }, 20_000)).toBe(0)
  })
})

describe('what comes from outside', () => {
  it('reads rates for the currencies it knows, and refuses nonsense', () => {
    expect(dailyRatesSchema.safeParse({ date: '2027-01-02', perSgd: { JPY: 125 } }).success).toBe(
      true,
    )
    expect(dailyRatesSchema.safeParse({ date: '2027-01-02', perSgd: { JPY: 0 } }).success).toBe(
      false,
    )
    expect(dailyRatesSchema.safeParse({ date: 'today', perSgd: {} }).success).toBe(false)
  })

  it('takes an overseas amount in whole units, never in SGD', () => {
    const yen = { currency: 'JPY', amount: 3200, rate: 125, isEstimate: true }
    expect(overseasAmountSchema.safeParse(yen).success).toBe(true)
    expect(overseasAmountSchema.safeParse({ ...yen, currency: 'SGD' }).success).toBe(false)
    expect(overseasAmountSchema.safeParse({ ...yen, amount: 3200.5 }).success).toBe(false)
  })
})
