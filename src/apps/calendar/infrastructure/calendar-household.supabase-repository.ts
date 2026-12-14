import type { SupabaseClient } from '@supabase/supabase-js'
import { pickColumn } from './calendar.mappers'

/** What every Calendar Supabase repository needs to read and save as the signed-in person. */
export type CalendarDb = {
  /** Made per request on the server, so row-level security knows who is asking. */
  client: SupabaseClient
  householdId: string
  /** The signed-in person: whose "seen" list it is, and who a delete is recorded against. */
  userId: string
  /** The phone's time zone, for the date-only columns (see `zonedDateKey`). */
  timeZone: string
}

/** A database failure is unexpected, so it throws (standards §3), saying what was being done. */
export const calendarDbError = (what: string, error: { message?: string; code?: string }) =>
  new Error(`calendar: ${what} failed: ${error.message || error.code || 'unknown error'}`)

/** Postgres's "that row already exists" code. */
export const UNIQUE_VIOLATION = '23505'

/**
 * The household the signed-in person belongs to, or null when they are in none.
 * Row-level security only shows a person their own memberships.
 */
export const findCalendarHouseholdId = async (client: SupabaseClient, userId: string) => {
  const { data, error } = await client
    .schema('core')
    .from('household_members')
    .select('household_id')
    .eq('user_id', userId)
    .eq('is_deleted', false)
    .order('created_at')
    .limit(1)
  if (error) throw calendarDbError('find household', error)
  return pickColumn(data, 'household_id')[0] ?? null
}
