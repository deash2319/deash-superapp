import { deleteFoodEntry, restoreFoodEntry } from '../application/macros-delete-food-entry.use-case'
import type { FoodEntryRepository } from '../application/macros-food-entry.repository'
import { createMemoryFoodEntryRepository } from '../application/macros-food-entry.memory-repository'
import { createMemoryBurnRepository } from '../application/macros-burn.memory-repository'
import type { BurnRepository } from '../application/macros-burn.repository'
import { createMemoryDayMarkRepository } from '../application/macros-day-mark.memory-repository'
import type { DayMarkRepository } from '../application/macros-day-mark.repository'
import { getOverview } from '../application/macros-get-overview.use-case'
import { markDay } from '../application/macros-mark-day.use-case'
import type { MealPhotoRepository, NewId } from '../application/macros.ports'
import { createMemoryPhotoBucket } from '@/lib/photo/photo-bucket.memory-repository'
import { createSupabasePhotoBucket } from '@/lib/photo/photo-bucket.supabase-repository'
import { saveFoodEntry } from '../application/macros-save-food-entry.use-case'
import { saveTargets } from '../application/macros-save-targets.use-case'
import type { TargetRepository } from '../application/macros-target.repository'
import { createMemoryTargetRepository } from '../application/macros-target.memory-repository'
import {
  createSupabaseFoodEntryRepository,
  type MacrosSupabaseContext,
} from '../infrastructure/macros-food-entry.supabase-repository'
import { createSupabaseBurnRepository } from '../infrastructure/macros-burn.supabase-repository'
import { createSupabaseDayMarkRepository } from '../infrastructure/macros-day-mark.supabase-repository'
import { createSupabaseTargetRepository } from '../infrastructure/macros-target.supabase-repository'
import { createMacrosMocks, MOCK_PERSON_ID } from '../infrastructure/macros.mocks'

export type { MacrosOverview } from '../application/macros-get-overview.use-case'
export type { FoodEntryInput } from '../application/macros-save-food-entry.use-case'
export type { MealDescription, MealThumbnail } from '../application/macros.ports'
export type { DayMarkInput } from '../domain/macros-day-mark.entity'
export type { MealEstimate } from '../domain/macros-meal-estimate.entity'

export type MacrosRepositories = {
  entries: FoodEntryRepository
  targets: TargetRepository
  photos: MealPhotoRepository
  burns: BurnRepository
  marks: DayMarkRepository
}

/** The private bucket meal thumbnails are kept in (01-architecture, Storage). */
export const MACROS_PHOTO_BUCKET = 'macros-photos'

type MacrosContainerOptions = { personId: string; newId?: NewId }

/**
 * Composition root for the use cases that read and change data. The AI estimate is not here:
 * it runs on the server only, in `macros.actions.ts`, because it needs the API key.
 */
export const createMacrosContainer = (
  repositories: MacrosRepositories,
  { personId, newId = () => crypto.randomUUID() }: MacrosContainerOptions,
) => {
  const { entries, targets, photos, burns, marks } = repositories
  return {
    getOverview: getOverview({ entries, targets, photos, burns, marks, personId }),
    saveFoodEntry: saveFoodEntry({ entries, photos, newId, personId }),
    deleteFoodEntry: deleteFoodEntry({ entries }),
    restoreFoodEntry: restoreFoodEntry({ entries }),
    markDay: markDay({ marks, personId }),
    saveTargets: saveTargets({ targets, personId }),
  }
}

export type MacrosContainer = ReturnType<typeof createMacrosContainer>

/** What the mock phase starts from: two weeks of sample meals, or nothing. */
export type MacrosMockStart = 'sample' | 'empty'

/**
 * The same use cases on memory repositories, built in the browser. Used by the tests, and by
 * the screens when the app has no database set up (local work without Supabase settings).
 */
export const createMockMacrosContainer = (start: MacrosMockStart, now: Date) =>
  createMacrosContainer(
    {
      entries: createMemoryFoodEntryRepository(start === 'sample' ? createMacrosMocks(now) : []),
      targets: createMemoryTargetRepository(),
      photos: createMemoryPhotoBucket(),
      burns: createMemoryBurnRepository(),
      marks: createMemoryDayMarkRepository(),
    },
    { personId: MOCK_PERSON_ID },
  )

/**
 * The real thing: the same use cases on Supabase repositories, for the signed-in person in
 * their household. Built on the server, once per request, by the server actions.
 */
export const createSupabaseMacrosContainer = (context: MacrosSupabaseContext) =>
  createMacrosContainer(
    {
      entries: createSupabaseFoodEntryRepository(context),
      targets: createSupabaseTargetRepository(context),
      photos: createSupabasePhotoBucket({
        client: context.client,
        bucket: MACROS_PHOTO_BUCKET,
        householdId: context.householdId,
        owner: 'macros',
      }),
      burns: createSupabaseBurnRepository(context),
      marks: createSupabaseDayMarkRepository(context),
    },
    { personId: context.userId },
  )
