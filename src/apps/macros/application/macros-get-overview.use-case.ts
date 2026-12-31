import { DEFAULT_TARGETS } from '../domain/macros.constants'
import type { Burn } from '../domain/macros-burn.entity'
import { addDaysToKey, fromDateKey, type DateKey } from '../domain/macros-day.entity'
import type { DayMark } from '../domain/macros-day-mark.entity'
import type { FoodEntry } from '../domain/macros-food-entry.entity'
import type { Nutrition } from '../domain/macros-nutrition.entity'
import type { MealPhotoRepository } from './macros.ports'
import type { BurnRepository } from './macros-burn.repository'
import type { DayMarkRepository } from './macros-day-mark.repository'
import type { FoodEntryRepository } from './macros-food-entry.repository'
import type { TargetRepository } from './macros-target.repository'

/** Everything the screens show. */
export type MacrosOverview = {
  targets: Nutrition
  /** True until the person saves their own targets, so the app can suggest it. */
  usesDefaultTargets: boolean
  entries: FoodEntry[]
  /** Calories burnt by exercise in the same days, from Gym through core (ADR-0017). */
  burns: Burn[]
  /** Meals skipped, and days left out or said to be complete, in the same days. */
  marks: DayMark[]
}

type GetOverviewDeps = {
  entries: FoodEntryRepository
  targets: TargetRepository
  photos: MealPhotoRepository
  burns: BurnRepository
  marks: DayMarkRepository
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
  ({ entries, targets, photos, burns, marks, personId }: GetOverviewDeps) =>
  async (since: DateKey): Promise<MacrosOverview> => {
    // A day early, as the server's midnight may come before the phone's; extra burns do no harm.
    const burnsSince = fromDateKey(addDaysToKey(since, -1))
    const [listed, saved, burnt, said] = await Promise.all([
      entries.listForPerson(personId, since),
      targets.findForPerson(personId),
      burns.listForPerson(personId, burnsSince),
      marks.listForPerson(personId, since),
    ])
    const found = await withPhotoUrls(photos, listed)
    if (!saved) {
      return {
        targets: { ...DEFAULT_TARGETS },
        usesDefaultTargets: true,
        entries: found,
        burns: burnt,
        marks: said,
      }
    }
    const { calories, proteinG, carbsG, fatG } = saved
    return {
      targets: { calories, proteinG, carbsG, fatG },
      usesDefaultTargets: false,
      entries: found,
      burns: burnt,
      marks: said,
    }
  }
