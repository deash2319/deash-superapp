import type { SupabaseClient } from '@supabase/supabase-js'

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
