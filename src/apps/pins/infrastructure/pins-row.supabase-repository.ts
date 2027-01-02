import type { SupabaseClient } from '@supabase/supabase-js'
import type { PlaceRepository } from '../application/pins-place.repository'
import type { RowRepository } from '../application/pins-row.repository'
import { PLACE_ROWS, type RowMapper } from './pins.mappers'

/** Who is asking and for which household; every Supabase repository needs it. */
export type PinsSupabaseContext = {
  client: SupabaseClient
  householdId: string
  userId: string
}

/** Rows read at a time: PostgREST gives at most 1,000. */
export const PAGE_SIZE = 1000

/** Database errors are unexpected (the use cases already checked the input), so they throw. */
const throwIfFailed = (error: { message: string; code?: string } | null) => {
  if (error) throw new Error(`pins database error: ${error.message || error.code}`)
}

/**
 * One kind of Places row in its `pins.*` table. Row-level security decides who reads and writes
 * it; the household filter here only makes that plain.
 */
export const createSupabaseRowRepository = <T extends { id: string }>(
  { client, householdId, userId }: PinsSupabaseContext,
  mapper: RowMapper<T>,
): RowRepository<T> => {
  const table = () => client.schema('pins').from(mapper.table)
  return {
    list: async () => {
      const rows: T[] = []
      for (let from = 0; ; from += PAGE_SIZE) {
        const { data, error } = await table()
          .select(mapper.columns)
          .eq('household_id', householdId)
          .eq('is_deleted', false)
          .order('created_at')
          .order('id')
          .range(from, from + PAGE_SIZE - 1)
        throwIfFailed(error)
        rows.push(...(data ?? []).map(mapper.toRow))
        if (!data || data.length < PAGE_SIZE) return rows
      }
    },

    findById: async (id) => {
      const { data, error } = await table()
        .select(mapper.columns)
        .eq('household_id', householdId)
        .eq('id', id)
        .eq('is_deleted', false)
        .maybeSingle()
      throwIfFailed(error)
      return data ? mapper.toRow(data) : null
    },

    save: async (row) => {
      const { data, error } = await table()
        .upsert({ ...mapper.fromRow(row), household_id: householdId }, { onConflict: 'id' })
        .select(mapper.columns)
        .single()
      throwIfFailed(error)
      return mapper.toRow(data)
    },

    // DECISION: never DELETE; mark the row instead — ADR-0003
    softDelete: async (id) => {
      const { error } = await table()
        .update({ is_deleted: true, deleted_at: new Date().toISOString(), deleted_by: userId })
        .eq('household_id', householdId)
        .eq('id', id)
      throwIfFailed(error)
    },

    restore: async (id) => {
      const { data, error } = await table()
        .update({ is_deleted: false, deleted_at: null, deleted_by: null })
        .eq('household_id', householdId)
        .eq('id', id)
        .eq('is_deleted', true)
        .select('id')
      throwIfFailed(error)
      return (data ?? []).length > 0
    },
  }
}

/** Places, where a change is saved by the database only if nobody saved one since. */
export const createSupabasePlaceRepository = (context: PinsSupabaseContext): PlaceRepository => ({
  ...createSupabaseRowRepository(context, PLACE_ROWS),
  saveIfSame: async (place) => {
    const { data, error } = await context.client
      .schema('pins')
      .from(PLACE_ROWS.table)
      .update(PLACE_ROWS.fromRow(place))
      .eq('household_id', context.householdId)
      .eq('id', place.id)
      .eq('is_deleted', false)
      .eq('updated_at', place.version)
      .select(PLACE_ROWS.columns)
      .maybeSingle()
    throwIfFailed(error)
    return data ? PLACE_ROWS.toRow(data) : null
  },
})
