import { PRICE_BANDS, type PriceBand } from './pins.constants'

const [UNDER, MIDDLE, OVER] = PRICE_BANDS
const MIDDLE_FROM_CENTS = 20_00
const MIDDLE_TO_CENTS = 40_00

/** The price tab a place is under; null when nobody knows what it costs, which only All shows. */
export const priceBand = (sgdCents: number | null): PriceBand | null => {
  if (sgdCents === null) return null
  if (sgdCents < MIDDLE_FROM_CENTS) return UNDER
  return sgdCents <= MIDDLE_TO_CENTS ? MIDDLE : OVER
}

/** "$21" or "$9.50": cents only when there are some. */
export const dollars = (cents: number) =>
  `$${cents % 100 === 0 ? (cents / 100).toLocaleString('en-SG') : (cents / 100).toFixed(2)}`

type Priced = {
  priceLowCents: number | null
  priceHighCents: number | null
  currency: string
  priceSgdCents: number | null
}

/** What one person pays, in SGD: "$15–25 a person", or "about $18" when it was converted. */
export const priceLabel = (place: Priced): string | null => {
  const { priceLowCents: low, priceHighCents: high, currency, priceSgdCents } = place
  if (currency === 'SGD' && low !== null && high !== null) {
    return low === high
      ? `${dollars(low)} a person`
      : `${dollars(low)}–${dollars(high).slice(1)} a person`
  }
  if (priceSgdCents === null) return null
  return `about ${dollars(Math.round(priceSgdCents / 100) * 100)} a person`
}

/** What the place itself charges, for its page: "¥1,200–1,800". Null at home, where it adds nothing. */
export const localPriceLabel = (place: Priced): string | null => {
  const { priceLowCents: low, priceHighCents: high, currency } = place
  if (currency === 'SGD' || low === null || high === null) return null
  const format = new Intl.NumberFormat('en-SG', {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    maximumFractionDigits: 0,
  })
  return low === high ? format.format(low / 100) : format.formatRange(low / 100, high / 100)
}
