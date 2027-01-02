import type { Place } from './pins-place.entity'
import { priceBand } from './pins-price.entity'
import { PRICE_BAND_LABELS, UNSURE_LABELS } from './pins.constants'

/** "Kallang, $20–40": where a place is and its price tab, as far as they are known. */
export const placeLine = (place: Pick<Place, 'area' | 'city' | 'priceSgdCents'>) => {
  const band = priceBand(place.priceSgdCents)
  const price = place.priceSgdCents === 0 ? 'free' : band && PRICE_BAND_LABELS[band]
  return [place.area ?? place.city, price].filter(Boolean).join(', ')
}

/** "Not sure about the price and address", or null when nothing was guessed. */
export const unsureLine = ({ unsure }: Pick<Place, 'unsure'>): string | null => {
  if (unsure.length === 0) return null
  const names = unsure.map((field) => UNSURE_LABELS[field])
  return `Not sure about the ${new Intl.ListFormat('en-GB').format(names)}`
}
