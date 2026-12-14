import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { themeChoiceSchema } from './theme.entity'
import type { ThemePreferenceRepository } from './theme.ports'

/** What the Supabase repository needs: a client acting as the signed-in person. */
export type ThemeDb = {
  /** Made per request by the server, so row-level security sees who is asking. */
  client: SupabaseClient
  householdId: string
  userId: string
}

/** A database failure is unexpected, so it throws (standards §3) with where it happened. */
export const themeDbError = (what: string, error: { message?: string; code?: string }) =>
  new Error(`theme: ${what} failed: ${error.message || error.code || 'unknown error'}`)

const membershipSchema = z.object({ household_id: z.string() })

/**
 * The household the signed-in person belongs to, or null when they belong to none.
 * Row-level security only returns the person's own memberships.
 */
export const findThemeHouseholdId = async (client: SupabaseClient, userId: string) => {
  const { data, error } = await client
    .schema('core')
    .from('household_members')
    .select('household_id')
    .eq('user_id', userId)
    .eq('is_deleted', false)
    .order('created_at')
    .limit(1)
    .maybeSingle()
  if (error) throw themeDbError('find household', error)
  return data ? membershipSchema.parse(data).household_id : null
}

const rowSchema = z.object({ id: z.string(), theme: themeChoiceSchema })

// Two taps at once can both find no row and both insert; the second hits the live unique index.
const UNIQUE_VIOLATION = '23505'

/**
 * The person's choices in `core.user_app_prefs`. Both household members can read every row
 * there, so each query also filters on `user_id`; RLS stops writes to the other person's rows.
 */
export const createSupabaseThemeRepository = ({
  client,
  householdId,
  userId,
}: ThemeDb): ThemePreferenceRepository => {
  const table = () => client.schema('core').from('user_app_prefs')

  const findRow = async (appSlug: string) => {
    const { data, error } = await table()
      .select('id, theme')
      .eq('household_id', householdId)
      .eq('user_id', userId)
      .eq('app_slug', appSlug)
      .eq('is_deleted', false)
      .maybeSingle()
    if (error) throw themeDbError('find choice', error)
    return data ? rowSchema.parse(data) : null
  }

  const update = async (id: string, theme: string) => {
    const { error } = await table().update({ theme }).eq('id', id)
    if (error) throw themeDbError('save choice', error)
  }

  return {
    find: async (appSlug) => (await findRow(appSlug))?.theme ?? null,
    save: async (appSlug, theme) => {
      const existing = await findRow(appSlug)
      if (existing) return update(existing.id, theme)
      const { error } = await table().insert({
        household_id: householdId,
        app_slug: appSlug,
        theme,
      })
      if (!error) return
      if (error.code !== UNIQUE_VIOLATION) throw themeDbError('add choice', error)
      const raced = await findRow(appSlug)
      if (!raced) throw themeDbError('add choice', error)
      await update(raced.id, theme)
    },
  }
}
