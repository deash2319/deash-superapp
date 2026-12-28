/**
 * Mappers turn `core.push_subscriptions` rows (snake_case) into StoredPushSubscriptions and
 * back. Rows are checked with zod on the way in, so a changed column shows up as a clear error.
 */
import { z } from 'zod'
import type { StoredPushSubscription, ValidPushSubscriptionDraft } from './push.entity'

export const PUSH_COLUMNS = 'id, owner_id, app_slug, endpoint, p256dh, auth'

const pushRowSchema = z.object({
  id: z.string(),
  owner_id: z.string(),
  app_slug: z.string(),
  endpoint: z.string(),
  p256dh: z.string(),
  auth: z.string(),
})

export const toStoredPushSubscription = (row: unknown): StoredPushSubscription => {
  const parsed = pushRowSchema.parse(row)
  return {
    id: parsed.id,
    ownerId: parsed.owner_id,
    appSlug: parsed.app_slug,
    endpoint: parsed.endpoint,
    keys: { p256dh: parsed.p256dh, auth: parsed.auth },
  }
}

/**
 * The columns a phone's draft writes. `owner_id` and `created_by` are left out: the database
 * fills them in with the signed-in person, and RLS refuses any other owner.
 */
export const fromPushDraft = (draft: ValidPushSubscriptionDraft) => ({
  app_slug: draft.appSlug,
  endpoint: draft.endpoint,
  p256dh: draft.keys.p256dh,
  auth: draft.keys.auth,
  user_agent: draft.userAgent,
})

// DECISION: never DELETE; the row is marked deleted instead — ADR-0003
export const pushSoftDeleteColumns = (deletedBy: string | null, at: Date) => ({
  is_deleted: true,
  deleted_at: at.toISOString(),
  deleted_by: deletedBy,
})
