export type Point = { latitude: number; longitude: number }

const EARTH_RADIUS_M = 6_371_000
const radians = (degrees: number) => (degrees * Math.PI) / 180

/** Metres between two points, in a straight line over the ground. */
export const metresBetween = (a: Point, b: Point) => {
  const dLat = radians(b.latitude - a.latitude)
  const dLng = radians(b.longitude - a.longitude)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Where a place is, when that is known. */
export const pointOf = (place: {
  latitude: number | null
  longitude: number | null
}): Point | null =>
  place.latitude === null || place.longitude === null
    ? null
    : { latitude: place.latitude, longitude: place.longitude }

/** "350 m", "2.4 km" or "38 km": only as exact as is useful for choosing. */
export const distanceLabel = (metres: number) => {
  const tens = Math.max(10, Math.round(metres / 10) * 10)
  if (tens < 1000) return `${tens} m`
  const km = metres / 1000
  return `${km < 9.95 ? km.toFixed(1) : Math.round(km)} km`
}
