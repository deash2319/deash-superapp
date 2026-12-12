import type { Result } from '@/lib/result'
import type { MacrosError } from '../domain/macros.constants'
import {
  foodEntryDraftSchema,
  type FoodEntry,
  type FoodEntryDraft,
} from '../domain/macros-food-entry.entity'
import type { NewId } from './macros.ports'
import type { FoodEntryRepository } from './macros-food-entry.repository'

type SaveFoodEntryDeps = { entries: FoodEntryRepository; newId: NewId; personId: string }

/** A food to save: `id` null adds it, an id changes that entry. */
export type FoodEntryInput = { id: string | null; draft: FoodEntryDraft }

/** Logs a food, or corrects one already logged. */
export const saveFoodEntry =
  ({ entries, newId, personId }: SaveFoodEntryDeps) =>
  async ({ id, draft }: FoodEntryInput): Promise<Result<FoodEntry, MacrosError>> => {
    const parsed = foodEntryDraftSchema.safeParse(draft)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }

    const existing = id ? await entries.findById(id) : null
    if (id && !existing) return { ok: false, error: 'not-found' }
    const entry: FoodEntry = {
      ...parsed.data,
      id: existing?.id ?? newId(),
      // An edit keeps the entry with whoever ate it.
      personId: existing?.personId ?? personId,
    }
    await entries.save(entry)
    return { ok: true, value: entry }
  }
