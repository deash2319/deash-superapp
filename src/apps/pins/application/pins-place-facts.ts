import { areaFor, SINGAPORE_AREAS } from '../domain/pins-area.entity'
import { HOME_COUNTRY } from '../domain/pins-country.entity'
import type { Place, PlaceFields } from '../domain/pins-place.entity'
import { pointOf } from '../domain/pins-point.entity'
import { plainName } from '../domain/pins-same-place.entity'
import type { UnsureField } from '../domain/pins.constants'
import type { PinsServices } from './pins.ports'

type Spot = Pick<Place, 'address' | 'postalCode' | 'latitude' | 'longitude'>

/** Fields marked as a guess, each once, with some added or taken off. */
export const markUnsure = (
  unsure: readonly UnsureField[],
  changes: Partial<Record<UnsureField, boolean>>,
): UnsureField[] => {
  const added = (Object.keys(changes) as UnsureField[]).filter((field) => changes[field])
  return [...new Set([...unsure.filter((field) => changes[field] !== false), ...added])]
}

/**
 * Finds where a place is on the map. Singapore goes by postal code, which is exact; elsewhere the
 * name helps. Not found leaves the address as it was given, with no point.
 */
export const locate =
  ({ findAddress }: Pick<PinsServices, 'findAddress'>) =>
  async (
    fields: Pick<PlaceFields, 'name' | 'country' | 'city' | 'address' | 'postalCode'>,
  ): Promise<Spot> => {
    const { country, address, postalCode } = fields
    const given = { address, postalCode, latitude: null, longitude: null }
    const tries =
      country === HOME_COUNTRY
        ? [postalCode, address]
        : [address && `${address}, ${fields.city}`, `${fields.name}, ${fields.city}`]
    for (const words of tries) {
      if (!words) continue
      const found = await findAddress({ country, words })
      const first = found.ok ? found.value[0] : undefined
      if (first) {
        return {
          address: address ?? first.address,
          postalCode: postalCode ?? first.postalCode,
          latitude: first.latitude,
          longitude: first.longitude,
        }
      }
    }
    return given
  }

/**
 * The area of a place. In Singapore it is worked out from the map and never typed. Elsewhere it is
 * what was said, in the spelling already used for that city.
 */
export const settleArea = (
  place: Pick<Place, 'country' | 'city' | 'latitude' | 'longitude'>,
  said: string | null,
  others: readonly Pick<Place, 'country' | 'city' | 'area'>[],
): { area: string | null; isUnsure: boolean } => {
  if (place.country === HOME_COUNTRY) {
    const point = pointOf(place)
    if (point) return areaFor(point)
    const isKnown = said !== null && SINGAPORE_AREAS.includes(said)
    return { area: isKnown ? said : null, isUnsure: true }
  }
  if (said === null) return { area: null, isUnsure: true }
  const used = others.find(
    (other) =>
      other.country === place.country &&
      plainName(other.city) === plainName(place.city) &&
      other.area !== null &&
      plainName(other.area) === plainName(said),
  )
  return { area: used?.area ?? said, isUnsure: false }
}

type PriceFields = Pick<Place, 'priceLowCents' | 'priceHighCents' | 'currency' | 'priceSgdCents'>

/** A price in cents, with the middle of its range in SGD. */
export const settlePrice =
  ({ toSgd }: Pick<PinsServices, 'toSgd'>) =>
  async (price: PlaceFields['price']): Promise<PriceFields> => {
    if (!price) {
      return { priceLowCents: null, priceHighCents: null, currency: 'SGD', priceSgdCents: null }
    }
    const low = Math.round(price.low * 100)
    const high = Math.round(price.high * 100)
    const middle = Math.round((low + high) / 2)
    return {
      priceLowCents: low,
      priceHighCents: high,
      currency: price.currency,
      priceSgdCents: price.currency === 'SGD' ? middle : await toSgd(middle, price.currency),
    }
  }
