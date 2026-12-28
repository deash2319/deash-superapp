import type { Result } from '@/lib/result'
import { pushEndpointSchema, type PushError } from './push.entity'
import type { PushSubscriptionRepository } from './push.ports'

type RemoveSubscriptionDeps = { subscriptions: PushSubscriptionRepository }

/** Stops sending to a phone after its owner turns notifications off. */
export const removeSubscription =
  ({ subscriptions }: RemoveSubscriptionDeps) =>
  async (endpoint: string): Promise<Result<null, PushError>> => {
    const parsed = pushEndpointSchema.safeParse(endpoint)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    await subscriptions.remove(parsed.data)
    return { ok: true, value: null }
  }
