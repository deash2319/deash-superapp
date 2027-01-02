import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { parseThemeChoice } from '@/lib/theme/theme.entity'
import type { HubLooks, HubMember } from './hub-context.entity'

const hubDbError = (what: string, error: { message?: string; code?: string }) =>
  new Error(`hub context: ${what} failed: ${error.message || error.code || 'unknown error'}`)

const profilesSchema = z.array(
  z.object({ id: z.string(), display_name: z.string(), colour: z.string().nullable() }),
)
const prefsSchema = z.array(
  z.object({ app_slug: z.string(), theme: z.unknown(), accents: z.unknown().optional() }),
)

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
 * How the asker sees each app: light or dark, and the colours they picked. Both members can read
 * every row of `core.user_app_prefs`, so the query filters on `user_id`.
 */
export const findLooks = async (client: SupabaseClient, userId: string): Promise<HubLooks> => {
  const { data, error } = await client
    .schema('core')
    .from('user_app_prefs')
    .select('app_slug, theme, accents')
    .eq('user_id', userId)
    .eq('is_deleted', false)
  if (error) throw hubDbError('read looks', error)
  const rows = prefsSchema.parse(data)
  return {
    themes: Object.fromEntries(rows.map((row) => [row.app_slug, parseThemeChoice(row.theme)])),
    accents: Object.fromEntries(rows.map((row) => [row.app_slug, row.accents])),
  }
}
