import { describe, expect, it } from 'vitest'
import { centsToInput, formatMoney, percentOf, sumCents, toCents } from './wedding-amount.entity'

describe('wedding amounts', () => {
  it.each([
    ['12', 1200],
    ['12.5', 1250],
    ['$1,204.30', 120430],
    ['S$ 80', 8000],
    ['.5', 50],
  ])('reads %s as %i cents', (input, cents) => {
    expect(toCents(input)).toBe(cents)
  })

  it.each(['', 'abc', '1.234', '-5', '$'])('does not read %j', (input) => {
    expect(toCents(input)).toBeNull()
  })

  it('formats whole dollars without cents and others with them', () => {
    expect(formatMoney(800000)).toBe('$8,000')
    expect(formatMoney(125050)).toBe('$1,250.50')
    expect(formatMoney(-500)).toBe('-$5')
  })

  it('gives an input value, a sum and a capped percent', () => {
    expect(centsToInput(30000)).toBe('300')
    expect(centsToInput(125050)).toBe('1250.50')
    expect(sumCents([100, 250])).toBe(350)
    expect(percentOf(50, 200)).toBe(25)
    expect(percentOf(300, 200)).toBe(100)
    expect(percentOf(5, 0)).toBe(0)
  })
})
