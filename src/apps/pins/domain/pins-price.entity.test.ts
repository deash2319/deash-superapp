import { describe, expect, it } from 'vitest'
import { dollars, localPriceLabel, priceBand, priceLabel } from './pins-price.entity'

const SGD = { currency: 'SGD', priceSgdCents: 2000 }

describe('priceBand', () => {
  it.each([
    [0, 'under-20'],
    [1999, 'under-20'],
    [2000, '20-40'],
    [4000, '20-40'],
    [4001, 'over-40'],
    [null, null],
  ] as const)('puts %s cents under %s', (cents, band) => {
    expect(priceBand(cents)).toBe(band)
  })
})

it('writes cents only when there are some', () => {
  expect(dollars(2100)).toBe('$21')
  expect(dollars(950)).toBe('$9.50')
  expect(dollars(123_400)).toBe('$1,234')
})

describe('priceLabel', () => {
  it('says what one person pays', () => {
    expect(priceLabel({ ...SGD, priceLowCents: 1500, priceHighCents: 2500 })).toBe(
      '$15–25 a person',
    )
    expect(priceLabel({ ...SGD, priceLowCents: 950, priceHighCents: 950 })).toBe('$9.50 a person')
  })

  it('converts a price from abroad, and says it is about that', () => {
    const yen = { priceLowCents: 120_000, priceHighCents: 180_000, currency: 'JPY' }
    expect(priceLabel({ ...yen, priceSgdCents: 1287 })).toBe('about $13 a person')
    expect(priceLabel({ ...yen, priceSgdCents: null })).toBeNull()
    expect(localPriceLabel({ ...yen, priceSgdCents: null })).toMatch(/^¥1,200\s–\s¥1,800$/)
  })

  it('says nothing when nobody knows', () => {
    const none = { ...SGD, priceLowCents: null, priceHighCents: null, priceSgdCents: null }
    expect(priceLabel(none)).toBeNull()
    expect(localPriceLabel(none)).toBeNull()
  })
})
