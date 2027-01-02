import type { Place } from '../domain/pins-place.entity'
import type { RowRepository } from './pins-row.repository'

/** Places, which both of us change, so a change says which version it started from. */
export type PlaceRepository = RowRepository<Place> & {
  /** Saves a change to a place that is still `place.version`; null when someone else was first. */
  saveIfSame: (place: Place) => Promise<Place | null>
}
