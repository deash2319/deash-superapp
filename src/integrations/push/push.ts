import 'server-only'
import { sendNotification, WebPushError } from 'web-push'
import type { PushDelivery, PushMessage, StoredPushSubscription } from '@/lib/push/push.entity'
import type { PushSender } from '@/lib/push/push.ports'

/** The VAPID keys that prove our server sent a message, or null until they are added. */
export const pushEnv = () => {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  const privateKey = process.env.VAPID_PRIVATE_KEY
  const subject = process.env.VAPID_SUBJECT
  return publicKey && privateKey && subject ? { publicKey, privateKey, subject } : null
}

// A reminder is stale after a while: an hour is long enough for a phone that was off to catch up.
const TTL_SECONDS = 60 * 60

/** The push service's answer for a phone that turned notifications off or was reset. */
const GONE = new Set([404, 410])

/**
 * Sends one encrypted message to one phone through its push service (Apple, Google, Mozilla).
 * Returns `null` until the VAPID keys are set, so callers can say what is missing.
 */
export const createWebPushSender = (): PushSender | null => {
  const env = pushEnv()
  if (!env) return null
  const vapidDetails = {
    subject: env.subject,
    publicKey: env.publicKey,
    privateKey: env.privateKey,
  }

  return async (
    subscription: StoredPushSubscription,
    message: PushMessage,
  ): Promise<PushDelivery> => {
    try {
      await sendNotification(
        { endpoint: subscription.endpoint, keys: subscription.keys },
        JSON.stringify(message),
        { vapidDetails, TTL: TTL_SECONDS, urgency: 'high', timeout: 10_000 },
      )
      return 'sent'
    } catch (error) {
      if (error instanceof WebPushError && GONE.has(error.statusCode)) return 'gone'
      // Never log the address or keys: they let anyone message the phone.
      const status = error instanceof WebPushError ? error.statusCode : 'no answer'
      console.error(`push: sending to ${subscription.id} failed (${status})`)
      return 'failed'
    }
  }
}
