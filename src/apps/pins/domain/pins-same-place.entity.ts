import { metresBetween, pointOf } from './pins-point.entity'

type Known = {
  name: string
  country: string
  city: string
  postalCode: string | null
  latitude: number | null
  longitude: number | null
  googlePlaceId: string | null
}

const SAME_SPOT_METRES = 150

/** A name as people would match it: no case, accents, spaces or punctuation. */
export const plainName = (name: string) =>
  name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')

/**
 * Whether two entries are one place. Outlets of a chain are not: each is somewhere else. When one
 * of them has no location yet, the same name in the same city is taken as the same place, unless
 * their postal codes differ.
 */
export const isSamePlace = (a: Known, b: Known) => {
  if (a.googlePlaceId && b.googlePlaceId) return a.googlePlaceId === b.googlePlaceId
  if (a.country !== b.country || plainName(a.name) !== plainName(b.name)) return false
  const from = pointOf(a)
  const to = pointOf(b)
  if (from && to) return metresBetween(from, to) <= SAME_SPOT_METRES
  if (a.postalCode && b.postalCode) return a.postalCode === b.postalCode
  return plainName(a.city) === plainName(b.city)
}
