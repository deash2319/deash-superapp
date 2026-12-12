import { DEFAULT_TARGETS } from '../domain/macros.constants'
import type { DateKey } from '../domain/macros-day.entity'
import type { FoodEntry } from '../domain/macros-food-entry.entity'
import type { Nutrition } from '../domain/macros-nutrition.entity'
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
  personId: string
}

/** Reads the person's targets and the foods they logged since `since`. */
export const getOverview =
  ({ entries, targets, personId }: GetOverviewDeps) =>
  async (since: DateKey): Promise<MacrosOverview> => {
    const [found, saved] = await Promise.all([
      entries.listForPerson(personId, since),
      targets.findForPerson(personId),
    ])
    if (!saved) return { targets: { ...DEFAULT_TARGETS }, usesDefaultTargets: true, entries: found }
    const { calories, proteinG, carbsG, fatG } = saved
    return {
      targets: { calories, proteinG, carbsG, fatG },
      usesDefaultTargets: false,
      entries: found,
    }
  }
