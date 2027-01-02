import { metresBetween, type Point } from './pins-point.entity'

/**
 * Singapore by the names we use for it: a name and the middle of each. A place belongs to the
 * nearest one. Areas are worked out from where a place is, so this list can change at any time
 * (Deon's first list, 2 Jan 2027).
 */
const CENTRES: readonly (readonly [name: string, latitude: number, longitude: number])[] = [
  ['Bugis', 1.3, 103.8556],
  ['Kampong Glam', 1.302, 103.8592],
  ['City Hall & Marina Bay', 1.2895, 103.856],
  ['Raffles Place & Boat Quay', 1.285, 103.8505],
  ['Tanjong Pagar & Telok Ayer', 1.279, 103.845],
  ['Chinatown', 1.2838, 103.843],
  ['Tiong Bahru', 1.285, 103.831],
  ['Robertson & Clarke Quay', 1.2905, 103.842],
  ['Orchard', 1.304, 103.832],
  ['Dhoby Ghaut & Bras Basah', 1.2985, 103.847],
  ['Little India & Farrer Park', 1.308, 103.853],
  ['Jalan Besar & Lavender', 1.311, 103.86],
  ['Kallang', 1.307, 103.869],
  ['Katong & Joo Chiat', 1.309, 103.902],
  ['East Coast & Siglap', 1.311, 103.922],
  ['Paya Lebar & Geylang', 1.316, 103.89],
  ['Novena & Balestier', 1.322, 103.847],
  ['Holland Village', 1.311, 103.796],
  ['Dempsey & Botanic Gardens', 1.308, 103.813],
  ['Queenstown & one-north', 1.298, 103.793],
  ['HarbourFront & Sentosa', 1.26, 103.822],
  ['Bukit Timah', 1.333, 103.793],
  ['Thomson & Bishan', 1.352, 103.839],
  ['Serangoon & Kovan', 1.354, 103.877],
  ['Ang Mo Kio', 1.37, 103.848],
  ['Hougang & Punggol', 1.385, 103.895],
  ['Yishun & Sembawang', 1.433, 103.83],
  ['Woodlands', 1.437, 103.787],
  ['Tampines & Pasir Ris', 1.358, 103.945],
  ['Bedok & Simei', 1.327, 103.94],
  ['Changi', 1.36, 103.989],
  ['Clementi & West Coast', 1.313, 103.764],
  ['Jurong', 1.335, 103.735],
  ['Bukit Batok & Choa Chu Kang', 1.367, 103.748],
]

export const SINGAPORE_AREAS: readonly string[] = CENTRES.map(([name]) => name)

/** Nearer than this to a tie, a person should look. */
const CLEAR_WIN = 1.25

/** The area of a point in Singapore, and whether another is almost as near. */
export const areaFor = (point: Point): { area: string; isUnsure: boolean } => {
  const ranked = CENTRES.map(([area, latitude, longitude]) => ({
    area,
    metres: metresBetween(point, { latitude, longitude }),
  })).sort((a, b) => a.metres - b.metres)
  const [first, second] = ranked
  if (!first || !second) throw new Error('pins: the list of areas is empty')
  return { area: first.area, isUnsure: second.metres < first.metres * CLEAR_WIN }
}
