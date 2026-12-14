import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type { MoneyPeople } from '../application/money.ports'
import { unwrap } from './money-rows.supabase-repository'

/** The household Money writes into, and the two people in it, as names for the screens. */
export type MoneyHousehold = { householdId: string; people: MoneyPeople }

const membershipSchema = z.array(z.object({ household_id: z.string(), user_id: z.string() }))
const profilesSchema = z.array(z.object({ id: z.string(), display_name: z.string() }))

/**
 * Finds the signed-in person's household and who else is in it, from `core`. Null when they
 * belong to none, so Money has nowhere to keep anything. Names fall back to "You" and
 * "Partner" when a profile is missing; they are only labels.
 */
export const loadMoneyHousehold = async (
  client: SupabaseClient,
  userId: string,
): Promise<MoneyHousehold | null> => {
  const own = membershipSchema.parse(
    unwrap(
      await client
        .schema('core')
        .from('household_members')
        .select('household_id, user_id')
        .eq('user_id', userId)
        .eq('is_deleted', false)
        .order('created_at')
        .range(0, 0),
      'find household',
    ),
  )
  const householdId = own[0]?.household_id
  if (!householdId) return null

  const members = membershipSchema.parse(
    unwrap(
      await client
        .schema('core')
        .from('household_members')
        .select('household_id, user_id')
        .eq('household_id', householdId)
        .eq('is_deleted', false)
        .order('created_at'),
      'list household members',
    ),
  )
  const ids = members.map((member) => member.user_id)
  const profiles = profilesSchema.parse(
    unwrap(
      await client
        .schema('core')
        .from('profiles')
        .select('id, display_name')
        .in('id', ids)
        .eq('is_deleted', false),
      'read names',
    ),
  )
  const nameOf = (id: string) => profiles.find((profile) => profile.id === id)?.display_name
  const partnerId = ids.find((id) => id !== userId)
  return {
    householdId,
    people: {
      me: { id: userId, name: nameOf(userId) ?? 'You' },
      partner: partnerId ? { id: partnerId, name: nameOf(partnerId) ?? 'Partner' } : null,
    },
  }
}
