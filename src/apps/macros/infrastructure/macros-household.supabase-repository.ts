import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { throwIfFailed } from './macros-food-entry.supabase-repository'

const memberSchema = z.object({ household_id: z.string() })

/**
 * The household the person belongs to, or null when they are in none yet. Every Macros row
 * carries a household id, and row-level security only shows rows of your own household.
 */
export const findHouseholdId = async (
  client: SupabaseClient,
  userId: string,
): Promise<string | null> => {
  const { data, error } = await client
    .schema('core')
    .from('household_members')
    .select('household_id')
    .eq('user_id', userId)
    .eq('is_deleted', false)
    .limit(1)
    .maybeSingle()
  throwIfFailed(error)
  return data ? memberSchema.parse(data).household_id : null
}
