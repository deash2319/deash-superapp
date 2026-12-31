import type { SupabaseClient } from '@supabase/supabase-js'
import type { FoodEntryRepository } from '../application/macros-food-entry.repository'
import type { FoodEntry } from '../domain/macros-food-entry.entity'
import { FOOD_ENTRY_COLUMNS, fromFoodEntry, toFoodEntry } from './macros.mappers'

/** Rows read at a time. */
export const ENTRIES_PAGE_SIZE = 1000

/** Who is asking, so rows are written to the right household and deletes say who did them. */
export type MacrosSupabaseContext = {
  client: SupabaseClient
  householdId: string
  userId: string
}

/** Database errors are unexpected (the use cases already checked the input), so they throw. */
export const throwIfFailed = (error: { message: string; code?: string } | null) => {
  if (error) throw new Error(`macros database error: ${error.message || error.code}`)
}

/**
 * Foods eaten, kept in `macros.food_entries`. Row-level security already limits every query to
 * the signed-in person's household; the household filter here only makes that intent plain.
 */
export const createSupabaseFoodEntryRepository = ({
  client,
  householdId,
  userId,
}: MacrosSupabaseContext): FoodEntryRepository => {
  const table = () => client.schema('macros').from('food_entries')

  return {
    listForPerson: async (personId, since) => {
      const entries: FoodEntry[] = []
      // PostgREST returns at most 1,000 rows, which a long look back can pass.
      for (let from = 0; ; from += ENTRIES_PAGE_SIZE) {
        const { data, error } = await table()
          .select(FOOD_ENTRY_COLUMNS)
          .eq('household_id', householdId)
          .eq('person_id', personId)
          .eq('is_deleted', false)
          .gte('eaten_on', since)
          .order('id')
          .range(from, from + ENTRIES_PAGE_SIZE - 1)
        throwIfFailed(error)
        entries.push(...(data ?? []).map(toFoodEntry))
        if (!data || data.length < ENTRIES_PAGE_SIZE) return entries
      }
    },

    findById: async (id) => {
      const { data, error } = await table()
        .select(FOOD_ENTRY_COLUMNS)
        .eq('id', id)
        .eq('is_deleted', false)
        .maybeSingle()
      throwIfFailed(error)
      return data ? toFoodEntry(data) : null
    },

    // One call that adds a new entry or overwrites the one with the same id.
    save: async (entry) => {
      const { error } = await table().upsert(
        { ...fromFoodEntry(entry), household_id: householdId },
        { onConflict: 'id' },
      )
      throwIfFailed(error)
    },

    // DECISION: never DELETE; mark the row instead — ADR-0003
    softDelete: async (id) => {
      const { error } = await table()
        .update({ is_deleted: true, deleted_at: new Date().toISOString(), deleted_by: userId })
        .eq('id', id)
        .eq('is_deleted', false)
      throwIfFailed(error)
    },

    restore: async (id) => {
      const { data, error } = await table()
        .update({ is_deleted: false, deleted_at: null, deleted_by: null })
        .eq('id', id)
        .eq('is_deleted', true)
        .select('id')
      throwIfFailed(error)
      return (data ?? []).length > 0
    },
  }
}
