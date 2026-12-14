import type { SupabaseClient } from '@supabase/supabase-js'
import type { PushRecipientRepository } from './push.ports'
import { PUSH_COLUMNS, pushSoftDeleteColumns, toStoredPushSubscription } from './push.mappers'
import { pushDbError } from './push-subscription.supabase-repository'

/**
 * Everyone's phones in `core.push_subscriptions`, for scheduled senders.
 * DECISION: read with the service role, which skips RLS, because a reminder acts for no
 * signed-in person — ADR-0010. Every query names the owner, so nothing else is read.
 */
export const createSupabasePushRecipientRepository = (
  admin: SupabaseClient,
): PushRecipientRepository => {
  const table = () => admin.schema('core').from('push_subscriptions')

  return {
    listFor: async (ownerId, appSlug) => {
      const { data, error } = await table()
        .select(PUSH_COLUMNS)
        .eq('owner_id', ownerId)
        .eq('app_slug', appSlug)
        .eq('is_deleted', false)
      if (error) throw pushDbError('list phones', error)
      return (data ?? []).map(toStoredPushSubscription)
    },
    markSent: async (id, at) => {
      const { error } = await table().update({ last_sent_at: at.toISOString() }).eq('id', id)
      if (error) throw pushDbError('mark sent', error)
    },
    markGone: async (id, at) => {
      // No person turned it off here, so nobody is recorded as deleting it.
      const { error } = await table()
        .update(pushSoftDeleteColumns(null, at))
        .eq('id', id)
        .eq('is_deleted', false)
      if (error) throw pushDbError('forget phone', error)
    },
  }
}
