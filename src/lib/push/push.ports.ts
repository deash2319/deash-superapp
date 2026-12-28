import type {
  PushDelivery,
  PushMessage,
  StoredPushSubscription,
  ValidPushSubscriptionDraft,
} from './push.entity'

/** The signed-in person's own phones, read and written with their session (RLS, ADR-0008). */
export type PushSubscriptionRepository = {
  /** Saves the phone, or refreshes its keys when that address is already saved. */
  save: (draft: ValidPushSubscriptionDraft) => Promise<void>
  /** Marks the phone's row deleted (ADR-0003); nothing is sent to it again. */
  remove: (endpoint: string) => Promise<void>
}

/** Everyone's phones, for scheduled senders that act for no one (service role, ADR-0010). */
export type PushRecipientRepository = {
  /** The person's live phones for one app. */
  listFor: (ownerId: string, appSlug: string) => Promise<StoredPushSubscription[]>
  markSent: (id: string, at: Date) => Promise<void>
  /** The push service said the phone turned notifications off: soft delete the row. */
  markGone: (id: string, at: Date) => Promise<void>
}

/** Encrypts and delivers one message to one phone (`src/integrations/push`). */
export type PushSender = (
  subscription: StoredPushSubscription,
  message: PushMessage,
) => Promise<PushDelivery>
