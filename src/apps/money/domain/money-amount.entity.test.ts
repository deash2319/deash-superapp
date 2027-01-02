import { describe, expect, it } from 'vitest'
import {
  centsToInput,
  formatMoney,
  formatSigned,
  percentOf,
  sumCents,
  toCents,
} from './money-amount.entity'

describe('toCents', () => {
  it('reads plain, dollar-signed and comma amounts', () => {
    expect(toCents('12')).toBe(1200)
    expect(toCents('12.5')).toBe(1250)
    expect(toCents('$1,204.30')).toBe(120430)
    expect(toCents(' S$ 0.99 ')).toBe(99)
    expect(toCents('.5')).toBe(50)
  })

  it('reads a minus or brackets as negative, as statements do', () => {
    expect(toCents('-14.20')).toBe(-1420)
    expect(toCents('(14.20)')).toBe(-1420)
  })

  it('refuses text, empty input and a third decimal', () => {
    expect(toCents('')).toBeNull()
    expect(toCents('abc')).toBeNull()
    expect(toCents('1.234')).toBeNull()
    expect(toCents('1.2.3')).toBeNull()
    expect(toCents('.')).toBeNull()
  })
})

describe('formatMoney', () => {
  it('drops cents on round totals and keeps them otherwise', () => {
    expect(formatMoney(231800)).toBe('$2,318')
    expect(formatMoney(1420)).toBe('$14.20')
    expect(formatMoney(-500)).toBe('-$5')
  })

  it('always shows cents when asked', () => {
    expect(formatMoney(1200, { exact: true })).toBe('$12.00')
  })
})

describe('helpers', () => {
  it('turns cents into an input value', () => {
    expect(centsToInput(1420)).toBe('14.20')
  })

  it('adds amounts', () => {
    expect(sumCents([100, 250, -50])).toBe(300)
    expect(sumCents([])).toBe(0)
  })

  it('gives a clamped whole percent', () => {
    expect(percentOf(620000, 2000000)).toBe(31)
    expect(percentOf(5, 0)).toBe(0)
    expect(percentOf(300, 200)).toBe(100)
  })
})

describe('formatSigned', () => {
  it('shows which way money goes, with a real minus sign', () => {
    expect([6338, -1500, 0].map(formatSigned)).toEqual(['+$63.38', '−$15.00', '$0.00'])
  })
})
