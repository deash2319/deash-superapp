import type { SupabaseClient } from '@supabase/supabase-js'
import { notifyUser } from './push-notify-user.use-case'
import { createSupabasePushRecipientRepository } from './push-recipient.supabase-repository'
import { removeSubscription } from './push-remove-subscription.use-case'
import { saveSubscription } from './push-save-subscription.use-case'
import {
  createSupabasePushSubscriptionRepository,
  type PushDb,
} from './push-subscription.supabase-repository'
import type { PushRecipientRepository, PushSender, PushSubscriptionRepository } from './push.ports'

/** Composition root for the signed-in side: turning a phone's notifications on and off. */
export const createPushContainer = (subscriptions: PushSubscriptionRepository) => ({
  save: saveSubscription({ subscriptions }),
  remove: removeSubscription({ subscriptions }),
})

export type PushContainer = ReturnType<typeof createPushContainer>

/** The real thing, acting as the signed-in person so RLS keeps each phone private. */
export const createSupabasePushContainer = (db: PushDb) =>
  createPushContainer(createSupabasePushSubscriptionRepository(db))

type NotifierOptions = { now?: () => Date }

/** Composition root for senders: `notify(ownerId, appSlug, message)` reaches every phone. */
export const createPushNotifier = (
  recipients: PushRecipientRepository,
  send: PushSender,
  { now = () => new Date() }: NotifierOptions = {},
) => ({ notify: notifyUser({ recipients, send, now }) })

export type PushNotifier = ReturnType<typeof createPushNotifier>

/** The scheduled sender's notifier, reading phones with the service role (ADR-0010). */
export const createSupabasePushNotifier = (admin: SupabaseClient, send: PushSender) =>
  createPushNotifier(createSupabasePushRecipientRepository(admin), send)
