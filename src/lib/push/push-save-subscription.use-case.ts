import type { Result } from '@/lib/result'
import {
  pushSubscriptionDraftSchema,
  type PushError,
  type PushSubscriptionDraft,
} from './push.entity'
import type { PushSubscriptionRepository } from './push.ports'

type SaveSubscriptionDeps = { subscriptions: PushSubscriptionRepository }

/** Keeps the phone that just allowed notifications, so senders can reach it. */
export const saveSubscription =
  ({ subscriptions }: SaveSubscriptionDeps) =>
  async (draft: PushSubscriptionDraft): Promise<Result<null, PushError>> => {
    const parsed = pushSubscriptionDraftSchema.safeParse(draft)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    await subscriptions.save(parsed.data)
    return { ok: true, value: null }
  }
