import type { Result } from '@/lib/result'
import type { MacrosError } from '../domain/macros.constants'
import type { FoodEntryRepository } from './macros-food-entry.repository'

type DeleteFoodEntryDeps = { entries: FoodEntryRepository }

/** Takes a food off the day; the row is only marked deleted (ADR-0003). */
export const deleteFoodEntry =
  ({ entries }: DeleteFoodEntryDeps) =>
  async (id: string): Promise<Result<void, MacrosError>> => {
    if (!(await entries.findById(id))) return { ok: false, error: 'not-found' }
    await entries.softDelete(id)
    return { ok: true, value: undefined }
  }

/** Puts back a food deleted by mistake, for the Undo button. */
export const restoreFoodEntry =
  ({ entries }: DeleteFoodEntryDeps) =>
  async (id: string): Promise<Result<void, MacrosError>> =>
    (await entries.restore(id)) ? { ok: true, value: undefined } : { ok: false, error: 'not-found' }
