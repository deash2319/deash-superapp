import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

/** What every Aligner Supabase repository needs: a client acting as the signed-in person. */
export type AlignerDb = {
  /** Made per request by the server, so row-level security sees who is asking. */
  client: SupabaseClient
  householdId: string
  /** The signed-in person: the wearer, and who a soft delete is recorded against. */
  userId: string
}

/** A database failure is unexpected, so it throws (standards §3) with where it happened. */
export const alignerDbError = (what: string, error: { message?: string; code?: string }) =>
  new Error(`aligner: ${what} failed: ${error.message || error.code || 'unknown error'}`)

const membershipSchema = z.object({ household_id: z.string() })

/**
 * The household the signed-in person belongs to, or null when they belong to none.
 * Row-level security only returns the person's own households, so no user filter is needed.
 */
export const findAlignerHouseholdId = async (client: SupabaseClient, userId: string) => {
  const { data, error } = await client
    .schema('core')
    .from('household_members')
    .select('household_id')
    .eq('user_id', userId)
    .eq('is_deleted', false)
    .order('created_at')
    .limit(1)
    .maybeSingle()
  if (error) throw alignerDbError('find household', error)
  return data ? membershipSchema.parse(data).household_id : null
}
