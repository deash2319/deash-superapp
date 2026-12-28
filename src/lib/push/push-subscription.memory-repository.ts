import type { StoredPushSubscription, ValidPushSubscriptionDraft } from './push.entity'
import type { PushRecipientRepository, PushSubscriptionRepository } from './push.ports'

/** A row as the memory repository keeps it, with the soft-delete and sent marks. */
export type MemoryPushRow = StoredPushSubscription & {
  userAgent: string | null
  lastSentAt: Date | null
  isDeleted: boolean
  deletedAt: Date | null
}

type MemoryPushOptions = {
  /** The person whose session saves and removes phones. */
  ownerId: string
  seed?: MemoryPushRow[]
  newId?: () => string
  now?: () => Date
}

/**
 * Both push ports over one list held in memory, for tests (ADR-0007). Saving acts as `ownerId`;
 * the recipient side reads everyone's rows, like the service role.
 */
export const createMemoryPushRepository = ({
  ownerId,
  seed = [],
  newId = () => crypto.randomUUID(),
  now = () => new Date(),
}: MemoryPushOptions) => {
  const rows: MemoryPushRow[] = seed.map((row) => ({ ...row }))
  const live = () => rows.filter((row) => !row.isDeleted)
  const softDelete = (row: MemoryPushRow, at: Date) => {
    row.isDeleted = true
    row.deletedAt = at
  }

  const subscriptions: PushSubscriptionRepository = {
    save: async (draft: ValidPushSubscriptionDraft) => {
      const existing = live().find(
        (row) => row.endpoint === draft.endpoint && row.ownerId === ownerId,
      )
      if (existing) {
        existing.keys = { ...draft.keys }
        existing.appSlug = draft.appSlug
        existing.userAgent = draft.userAgent
        return
      }
      rows.push({
        id: newId(),
        ownerId,
        appSlug: draft.appSlug,
        endpoint: draft.endpoint,
        keys: { ...draft.keys },
        userAgent: draft.userAgent,
        lastSentAt: null,
        isDeleted: false,
        deletedAt: null,
      })
    },
    remove: async (endpoint) => {
      live()
        .filter((row) => row.endpoint === endpoint && row.ownerId === ownerId)
        .forEach((row) => softDelete(row, now()))
    },
  }

  const recipients: PushRecipientRepository = {
    listFor: async (owner, appSlug) =>
      live()
        .filter((row) => row.ownerId === owner && row.appSlug === appSlug)
        .map(({ id, ownerId: rowOwner, appSlug: slug, endpoint, keys }) => ({
          id,
          ownerId: rowOwner,
          appSlug: slug,
          endpoint,
          keys: { ...keys },
        })),
    markSent: async (id, at) => {
      const row = live().find((candidate) => candidate.id === id)
      if (row) row.lastSentAt = at
    },
    markGone: async (id, at) => {
      const row = live().find((candidate) => candidate.id === id)
      if (row) softDelete(row, at)
    },
  }

  /** Every row, deleted ones too, for tests to look at. */
  const all = () => rows.map((row) => ({ ...row, keys: { ...row.keys } }))

  return { subscriptions, recipients, all }
}
