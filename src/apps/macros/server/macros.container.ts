import { deleteFoodEntry, restoreFoodEntry } from '../application/macros-delete-food-entry.use-case'
import type { FoodEntryRepository } from '../application/macros-food-entry.repository'
import { createMemoryFoodEntryRepository } from '../application/macros-food-entry.memory-repository'
import { getOverview } from '../application/macros-get-overview.use-case'
import type { NewId } from '../application/macros.ports'
import { saveFoodEntry } from '../application/macros-save-food-entry.use-case'
import { saveTargets } from '../application/macros-save-targets.use-case'
import type { TargetRepository } from '../application/macros-target.repository'
import { createMemoryTargetRepository } from '../application/macros-target.memory-repository'
import { createMacrosMocks, MOCK_PERSON_ID } from '../infrastructure/macros.mocks'

export type { MacrosOverview } from '../application/macros-get-overview.use-case'
export type { FoodEntryInput } from '../application/macros-save-food-entry.use-case'
export type { MealDescription } from '../application/macros.ports'
export type { MealEstimate } from '../domain/macros-meal-estimate.entity'

export type MacrosRepositories = { entries: FoodEntryRepository; targets: TargetRepository }

type MacrosContainerOptions = { personId: string; newId?: NewId }

/**
 * Composition root for the use cases that read and change data. The AI estimate is not here:
 * it runs on the server only, in `macros.actions.ts`, because it needs the API key.
 */
export const createMacrosContainer = (
  repositories: MacrosRepositories,
  { personId, newId = () => crypto.randomUUID() }: MacrosContainerOptions,
) => {
  const { entries, targets } = repositories
  return {
    getOverview: getOverview({ entries, targets, personId }),
    saveFoodEntry: saveFoodEntry({ entries, newId, personId }),
    deleteFoodEntry: deleteFoodEntry({ entries }),
    restoreFoodEntry: restoreFoodEntry({ entries }),
    saveTargets: saveTargets({ targets, personId }),
  }
}

export type MacrosContainer = ReturnType<typeof createMacrosContainer>

/** What the mock phase starts from: two weeks of sample meals, or nothing. */
export type MacrosMockStart = 'sample' | 'empty'

/**
 * The same use cases on memory repositories, built in the browser so nothing reaches the
 * database while the screens are reviewed. Supabase repositories replace these next.
 */
export const createMockMacrosContainer = (start: MacrosMockStart, now: Date) =>
  createMacrosContainer(
    {
      entries: createMemoryFoodEntryRepository(start === 'sample' ? createMacrosMocks(now) : []),
      targets: createMemoryTargetRepository(),
    },
    { personId: MOCK_PERSON_ID },
  )
