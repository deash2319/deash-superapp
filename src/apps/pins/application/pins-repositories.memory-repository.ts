import type { PhotoBucket } from '@/lib/photo/photo-bucket'
import { createMemoryPhotoBucket } from '@/lib/photo/photo-bucket.memory-repository'
import type { Link } from '../domain/pins-link.entity'
import type { Place } from '../domain/pins-place.entity'
import type { PersonSettings } from '../domain/pins-settings.entity'
import type { Still } from '../domain/pins-still.entity'
import type { Plan, Rating, Visit, VisitPhoto, Want } from '../domain/pins-visit.entity'
import type { PinsRepositories } from './pins-repositories.repository'
import {
  createMemoryPlaceRepository,
  createMemoryRowRepository,
} from './pins-row.memory-repository'

export type PinsSeed = {
  places: Place[]
  links: Link[]
  stills: Still[]
  plans: Plan[]
  visits: Visit[]
  visitPhotos: VisitPhoto[]
  ratings: Rating[]
  wants: Want[]
  settings: PersonSettings[]
}

/** All of Places in memory, holding what it is given and nothing else. */
export const createMemoryPinsRepositories = (
  seed: Partial<PinsSeed> = {},
  media: PhotoBucket = createMemoryPhotoBucket(),
): PinsRepositories => ({
  places: createMemoryPlaceRepository(seed.places),
  links: createMemoryRowRepository(seed.links),
  stills: createMemoryRowRepository(seed.stills),
  plans: createMemoryRowRepository(seed.plans),
  visits: createMemoryRowRepository(seed.visits),
  visitPhotos: createMemoryRowRepository(seed.visitPhotos),
  ratings: createMemoryRowRepository(seed.ratings),
  wants: createMemoryRowRepository(seed.wants),
  settings: createMemoryRowRepository(seed.settings),
  media,
})
