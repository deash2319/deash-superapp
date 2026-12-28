'use server'

import type { Result } from '@/lib/result'
import { pushEndpointSchema, pushSubscriptionDraftSchema, type PushError } from './push.entity'
import { getSignedInPush } from './push.queries'

// Each action is a door from the phone into the server. Anyone can knock on it directly, so
// each one checks its input with zod first, then who is signed in, before a use case runs.

const invalid: Result<null, PushError> = { ok: false, error: 'invalid-input' }

/** Keeps the phone that just allowed notifications for one app. */
export const savePushSubscription = async (draft: unknown): Promise<Result<null, PushError>> => {
  const parsed = pushSubscriptionDraftSchema.safeParse(draft)
  if (!parsed.success) return invalid
  return (await getSignedInPush()).save(parsed.data)
}

/** Stops sending to the phone after its owner turns notifications off. */
export const removePushSubscription = async (
  endpoint: unknown,
): Promise<Result<null, PushError>> => {
  const parsed = pushEndpointSchema.safeParse(endpoint)
  if (!parsed.success) return invalid
  return (await getSignedInPush()).remove(parsed.data)
}
