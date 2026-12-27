import type { SupabaseClient } from '@supabase/supabase-js'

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

/** Supabase hands back at most 1,000 rows per request. */
export const PAGE_SIZE = 1000

type Page = { data: unknown[] | null; error: { message?: string; code?: string } | null }

/**
 * Reads every row a query matches, a page at a time, so years of events are never cut off at the
 * first 1,000. The query must be in an order that never ties, or a row can fall between pages.
 */
export const readAllRows = async (
  what: string,
  page: (from: number, to: number) => PromiseLike<Page>,
): Promise<unknown[]> => {
  const rows: unknown[] = []
  let batch: unknown[]
  do {
    const { data, error } = await page(rows.length, rows.length + PAGE_SIZE - 1)
    if (error) throw calendarDbError(what, error)
    batch = data ?? []
    rows.push(...batch)
  } while (batch.length === PAGE_SIZE)
  return rows
}

/** Postgres's "that row already exists" code. */
export const UNIQUE_VIOLATION = '23505'
