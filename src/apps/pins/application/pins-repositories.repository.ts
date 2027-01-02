import type { PhotoBucket } from '@/lib/photo/photo-bucket'
import type { Link } from '../domain/pins-link.entity'
import type { PersonSettings } from '../domain/pins-settings.entity'
import type { Still } from '../domain/pins-still.entity'
import type { Plan, Rating, Visit, VisitPhoto, Want } from '../domain/pins-visit.entity'
import type { PlaceRepository } from './pins-place.repository'
import type { RowRepository } from './pins-row.repository'

/** Everything Places keeps; the container builds it in memory or on Supabase. */
export type PinsRepositories = {
  places: PlaceRepository
  links: RowRepository<Link>
  stills: RowRepository<Still>
  plans: RowRepository<Plan>
  visits: RowRepository<Visit>
  visitPhotos: RowRepository<VisitPhoto>
  ratings: RowRepository<Rating>
  wants: RowRepository<Want>
  /** Only the reader's own. */
  settings: RowRepository<PersonSettings>
  /** Stills and our photos, as `<yyyy>/<file>.jpg` in the household's folder of `pins-media`. */
  media: PhotoBucket
}
