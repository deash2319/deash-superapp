import { z } from 'zod'

/** Expected failures of the push use cases. */
export type PushError = 'invalid-input'

/** What happened to one message: delivered, the phone has turned notifications off, or a fault. */
export type PushDelivery = 'sent' | 'gone' | 'failed'

const slugSchema = z.string().regex(/^[a-z][a-z0-9]*$/)

/** A phone's push address: always https, kept short like the database check. */
export const pushEndpointSchema = z
  .string()
  .max(1000)
  .regex(/^https:\/\/\S+$/)

/** What a phone hands over when it allows notifications for one mini-app. */
export const pushSubscriptionDraftSchema = z.object({
  appSlug: slugSchema,
  endpoint: pushEndpointSchema,
  keys: z.object({
    p256dh: z.string().min(1).max(200),
    auth: z.string().min(1).max(100),
  }),
  userAgent: z.string().max(500).nullable().default(null),
})

export type PushSubscriptionDraft = z.input<typeof pushSubscriptionDraftSchema>
export type ValidPushSubscriptionDraft = z.output<typeof pushSubscriptionDraftSchema>

/** A saved phone that a sender can deliver to. */
export type StoredPushSubscription = {
  id: string
  ownerId: string
  appSlug: string
  endpoint: string
  keys: { p256dh: string; auth: string }
}

/** One notification, as the service worker shows it. */
export const pushMessageSchema = z.object({
  title: z.string().trim().min(1).max(100),
  body: z.string().trim().max(300),
  /** Where tapping it opens, inside the app: a path such as `/aligner`. */
  url: z.string().regex(/^\/[^/]/),
  /** Messages with the same tag replace each other on the phone instead of piling up. */
  tag: z
    .string()
    .regex(/^[\w-]{1,64}$/)
    .optional(),
})

export type PushMessage = z.output<typeof pushMessageSchema>

/** How many phones got a message, had turned notifications off, or failed. */
export type PushTally = Record<PushDelivery, number>

export const emptyTally = (): PushTally => ({ sent: 0, gone: 0, failed: 0 })
