import type { SupabaseClient } from '@supabase/supabase-js'
import type { RowRepository } from '../application/nook-row.repository'
import type { RowMapper } from './nook.mappers'

/** Who is asking and for which household; every Supabase repository needs it. */
export type NookSupabaseContext = {
  client: SupabaseClient
  householdId: string
  userId: string
}

/** Rows read at a time: PostgREST gives at most 1,000, which years of notes can pass. */
export const PAGE_SIZE = 1000

/** Database errors are unexpected (the use cases already checked the input), so they throw. */
export const throwIfFailed = (error: { message: string; code?: string } | null) => {
  if (error) throw new Error(`nook database error: ${error.message || error.code}`)
}

type Page = PromiseLike<{
  data: unknown[] | null
  error: { message: string; code?: string } | null
}>

/** Reads every page of a query until one comes back short. */
export const readAllPages = async (readPage: (from: number, to: number) => Page) => {
  const rows: unknown[] = []
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await readPage(from, from + PAGE_SIZE - 1)
    throwIfFailed(error)
    rows.push(...(data ?? []))
    if (!data || data.length < PAGE_SIZE) return rows
  }
}

/**
 * One kind of Nook row in its `nook.*` table. Row-level security decides what is read (both
 * people's rows, less what the other person hid) and lets only the owner write (ADR-0032); the
 * household filter here only makes that plain.
 */
export const createSupabaseRowRepository = <T extends { id: string }>(
  { client, householdId, userId }: NookSupabaseContext,
  mapper: RowMapper<T>,
): RowRepository<T> => {
  const table = () => client.schema('nook').from(mapper.table)
  return {
    list: async () => {
      const rows = await readAllPages((from, to) =>
        table()
          .select(mapper.columns)
          .eq('household_id', householdId)
          .eq('is_deleted', false)
          .order('created_at')
          .order('id')
          .range(from, to),
      )
      return rows.map(mapper.toRow)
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
