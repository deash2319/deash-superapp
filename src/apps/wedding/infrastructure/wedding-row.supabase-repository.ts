import type { SupabaseClient } from '@supabase/supabase-js'
import type { RowRepository } from '../application/wedding-row.repository'
import type { RowMapper } from './wedding.mappers'

/** Who is asking and for which household; every Supabase repository needs it. */
export type WeddingSupabaseContext = {
  client: SupabaseClient
  householdId: string
  userId: string
}

/** Database errors are unexpected (the use cases already checked the input), so they throw. */
export const throwIfFailed = (error: { message: string; code?: string } | null) => {
  if (error) throw new Error(`wedding database error: ${error.message || error.code}`)
}

/**
 * One kind of wedding row in its `wedding.*` table. Row-level security already limits every
 * query to the signed-in person's household; the household filter here only makes that plain.
 * Removing a row only marks it deleted (ADR-0003).
 */
export const createSupabaseRowRepository = <T extends { id: string }>(
  { client, householdId, userId }: WeddingSupabaseContext,
  mapper: RowMapper<T>,
): RowRepository<T> => {
  const table = () => client.schema('wedding').from(mapper.table)

  return {
    list: async () => {
      const { data, error } = await table()
        .select(mapper.columns)
        .eq('household_id', householdId)
        .eq('is_deleted', false)
        .order('created_at')
        .order('id')
      throwIfFailed(error)
      return (data ?? []).map(mapper.toRow)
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
      const { error } = await table().upsert(
        { ...mapper.fromRow(row), household_id: householdId },
        { onConflict: 'id' },
      )
      throwIfFailed(error)
    },

    softDelete: async (id) => {
      const { error } = await table()
        .update({ is_deleted: true, deleted_at: new Date().toISOString(), deleted_by: userId })
        .eq('household_id', householdId)
        .eq('id', id)
      throwIfFailed(error)
    },
  }
}
