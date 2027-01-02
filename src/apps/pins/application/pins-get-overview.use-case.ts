import type { Link } from '../domain/pins-link.entity'
import type { Place } from '../domain/pins-place.entity'
import type { PersonSettings } from '../domain/pins-settings.entity'
import { coverOf, type ShownStill } from '../domain/pins-still.entity'
import type { Plan, Rating, ShownVisitPhoto, Visit, Want } from '../domain/pins-visit.entity'
import type { PinsRepositories } from './pins-repositories.repository'
import { readSettings } from './pins-save-settings.use-case'
import type { NewId } from './pins.ports'

/** Everything the screens show. */
export type PinsOverview = {
  /** Who is reading this. */
  personId: string
  places: Place[]
  links: Link[]
  /** Only the covers of decided places have an address; the rest are asked for when needed. */
  stills: ShownStill[]
  plans: Plan[]
  visits: Visit[]
  visitPhotos: ShownVisitPhoto[]
  ratings: Rating[]
  wants: Want[]
  settings: PersonSettings
}

/** Reads all of Places, with an address for every photo the first screens show, signed in one call. */
export const getOverview =
  (rows: PinsRepositories & { newId: NewId; personId: string }) =>
  async (): Promise<PinsOverview> => {
    const [places, links, stills, plans, visits, visitPhotos, ratings, wants, settings] =
      await Promise.all([
        rows.places.list(),
        rows.links.list(),
        rows.stills.list(),
        rows.plans.list(),
        rows.visits.list(),
        rows.visitPhotos.list(),
        rows.ratings.list(),
        rows.wants.list(),
        readSettings(rows),
      ])
    const waiting = new Set(
      places.filter(({ status }) => status === 'waiting').map((place) => place.id),
    )
    const covers = new Set(places.map((place) => coverOf(place, stills)?.id))
    const paths = [
      ...stills.filter((still) => waiting.has(still.placeId) || covers.has(still.id)),
      ...visitPhotos,
    ].map(({ path }) => path)
    const urls = paths.length > 0 ? await rows.media.urlsFor(paths) : {}
    const shown = <T extends { path: string }>(row: T) => ({ ...row, src: urls[row.path] ?? null })
    return {
      personId: rows.personId,
      places,
      links,
      stills: stills.map(shown),
      plans,
      visits,
      visitPhotos: visitPhotos.map(shown),
      ratings,
      wants,
      settings,
    }
  }
