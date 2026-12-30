import { z } from 'zod'
import type { Result } from '@/lib/result'
import { eventSnapshotSchema, isSameDraft } from '../domain/calendar-edit.entity'
import { draftOf, eventDraftSchema, type EventDraft } from '../domain/calendar-event.entity'
import type { CalendarError } from '../domain/calendar.constants'
import type { BadgeRepository } from './calendar-badge.repository'
import { changeEvent } from './calendar-change-event.use-case'
import type { EventRepository } from './calendar-event.repository'

export type SaveEventInput = {
  id: string
  draft: EventDraft
  /** The event as the form, the card or Undo started from. If it is no longer that, nothing is saved. */
  was: EventDraft
}

const saveEventSchema = z.object({
  id: z.string().min(1),
  draft: eventDraftSchema,
  was: eventSnapshotSchema,
})

type SaveEventDeps = { events: EventRepository; badges: BadgeRepository }

/**
 * Saves changes to an event, including Undo of an earlier change. Skipped days stay as they are.
 * Refused when the other person changed the event meanwhile, so theirs is never written over unseen.
 */
export const saveEvent =
  ({ events, badges }: SaveEventDeps) =>
  async (input: SaveEventInput): Promise<Result<void, CalendarError>> => {
    const parsed = saveEventSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { id, draft, was } = parsed.data
    const badgeList = await badges.listLive()
    if (!badgeList.some((badge) => badge.id === draft.badgeId)) {
      return { ok: false, error: 'not-found' }
    }
    return changeEvent({ events })(id, (stored) => {
      const current = draftOf(stored)
      // Already what is wanted, such as a save sent twice, is not a clash.
      return isSameDraft(current, was) || isSameDraft(current, draft)
        ? { ok: true, value: { ...stored, ...draft } }
        : { ok: false, error: 'changed-meanwhile' }
    })
  }
