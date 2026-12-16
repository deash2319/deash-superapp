import { DEFAULT_TARGETS } from '../domain/macros.constants'
import type { DateKey } from '../domain/macros-day.entity'
import type { FoodEntry } from '../domain/macros-food-entry.entity'
import type { Nutrition } from '../domain/macros-nutrition.entity'
import type { MealPhotoRepository } from './macros.ports'
import type { FoodEntryRepository } from './macros-food-entry.repository'
import type { TargetRepository } from './macros-target.repository'

/** Everything the screens show. */
export type MacrosOverview = {
  targets: Nutrition
  /** True until the person saves their own targets, so the app can suggest it. */
  usesDefaultTargets: boolean
  entries: FoodEntry[]
}

type GetOverviewDeps = {
  entries: FoodEntryRepository
  targets: TargetRepository
  photos: MealPhotoRepository
  personId: string
}

/** Gives each entry with a photo an address to show it; every photo is signed in one call. */
const withPhotoUrls = async (photos: MealPhotoRepository, entries: FoodEntry[]) => {
  const paths = entries.flatMap((entry) => (entry.photoPath ? [entry.photoPath] : []))
  if (paths.length === 0) return entries
  const urls = await photos.urlsFor(paths)
  return entries.map((entry) =>
    entry.photoPath ? { ...entry, photoUrl: urls[entry.photoPath] ?? null } : entry,
  )
}

/** Reads the person's targets and the foods they logged since `since`, with their photos. */
export const getOverview =
  ({ entries, targets, photos, personId }: GetOverviewDeps) =>
  async (since: DateKey): Promise<MacrosOverview> => {
    const [listed, saved] = await Promise.all([
      entries.listForPerson(personId, since),
      targets.findForPerson(personId),
    ])
    const found = await withPhotoUrls(photos, listed)
    if (!saved) return { targets: { ...DEFAULT_TARGETS }, usesDefaultTargets: true, entries: found }
    const { calories, proteinG, carbsG, fatG } = saved
    return {
      targets: { calories, proteinG, carbsG, fatG },
      usesDefaultTargets: false,
      entries: found,
    }
  }
