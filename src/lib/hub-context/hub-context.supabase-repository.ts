import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { parseThemeChoice, type ThemeChoice } from '@/lib/theme/theme.entity'
import type { HubMember } from './hub-context.entity'

const hubDbError = (what: string, error: { message?: string; code?: string }) =>
  new Error(`hub context: ${what} failed: ${error.message || error.code || 'unknown error'}`)

const profilesSchema = z.array(
  z.object({ id: z.string(), display_name: z.string(), colour: z.string().nullable() }),
)
const prefsSchema = z.array(z.object({ app_slug: z.string(), theme: z.unknown() }))

/**
 * The household's members. RLS returns your own profile and those of your household, so
 * someone in no household gets only themselves.
 */
export const findHubMembers = async (
  client: SupabaseClient,
  userId: string,
): Promise<HubMember[]> => {
  const { data, error } = await client
    .schema('core')
    .from('profiles')
    .select('id, display_name, colour')
    .eq('is_deleted', false)
  if (error) throw hubDbError('read members', error)
  return profilesSchema.parse(data).map((profile) => ({
    id: profile.id,
    name: profile.display_name,
    colour: profile.colour,
    isYou: profile.id === userId,
  }))
}

/**
 * The asker's saved light/dark choice per app. Both members can read every row of
 * `core.user_app_prefs`, so the query filters on `user_id`.
 */
export const findThemeChoices = async (
  client: SupabaseClient,
  userId: string,
): Promise<Partial<Record<string, ThemeChoice>>> => {
  const { data, error } = await client
    .schema('core')
    .from('user_app_prefs')
    .select('app_slug, theme')
    .eq('user_id', userId)
    .eq('is_deleted', false)
  if (error) throw hubDbError('read themes', error)
  return Object.fromEntries(
    prefsSchema.parse(data).map((row) => [row.app_slug, parseThemeChoice(row.theme)]),
  )
}
