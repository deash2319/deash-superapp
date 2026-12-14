import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type { PushSubscriptionRepository } from './push.ports'
import { fromPushDraft, pushSoftDeleteColumns } from './push.mappers'

/** What the Supabase repository needs: a client acting as the signed-in person. */
export type PushDb = {
  /** Made per request by the server, so row-level security sees who is asking. */
  client: SupabaseClient
  householdId: string
  userId: string
}

/** A database failure is unexpected, so it throws (standards §3) with where it happened. */
export const pushDbError = (what: string, error: { message?: string; code?: string }) =>
  new Error(`push: ${what} failed: ${error.message || error.code || 'unknown error'}`)

const membershipSchema = z.object({ household_id: z.string() })

/**
 * The household the signed-in person belongs to, or null when they belong to none.
 * Row-level security only returns the person's own memberships.
 */
export const findPushHouseholdId = async (client: SupabaseClient, userId: string) => {
  const { data, error } = await client
    .schema('core')
    .from('household_members')
    .select('household_id')
    .eq('user_id', userId)
    .eq('is_deleted', false)
    .order('created_at')
    .limit(1)
    .maybeSingle()
  if (error) throw pushDbError('find household', error)
  return data ? membershipSchema.parse(data).household_id : null
}

const idSchema = z.object({ id: z.string() })

/**
 * The signed-in person's phones in `core.push_subscriptions`. RLS only shows their own rows
 * (ADR-0008), so the other household member's phones are never read or changed here.
 */
export const createSupabasePushSubscriptionRepository = ({
  client,
  householdId,
  userId,
}: PushDb): PushSubscriptionRepository => {
  const table = () => client.schema('core').from('push_subscriptions')

  return {
    save: async (draft) => {
      const { data, error } = await table()
        .select('id')
        .eq('endpoint', draft.endpoint)
        .eq('is_deleted', false)
        .maybeSingle()
      if (error) throw pushDbError('find phone', error)

      const columns = fromPushDraft(draft)
      if (data) {
        // The same phone asked again (new keys after a reinstall, say): refresh its row.
        const { error: updateError } = await table()
          .update(columns)
          .eq('id', idSchema.parse(data).id)
        if (updateError) throw pushDbError('refresh phone', updateError)
        return
      }
      const { error: insertError } = await table().insert({
        ...columns,
        household_id: householdId,
      })
      if (insertError) throw pushDbError('save phone', insertError)
    },
    remove: async (endpoint) => {
      const { error } = await table()
        .update(pushSoftDeleteColumns(userId, new Date()))
        .eq('endpoint', endpoint)
        .eq('is_deleted', false)
      if (error) throw pushDbError('remove phone', error)
    },
  }
}
