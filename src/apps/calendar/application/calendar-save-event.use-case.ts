import { z } from 'zod'
import type { Result } from '@/lib/result'
import { eventDraftSchema, type EventDraft } from '../domain/calendar-event.entity'
import type { CalendarError } from '../domain/calendar.constants'
import type { BadgeRepository } from './calendar-badge.repository'
import type { EventRepository } from './calendar-event.repository'

export type SaveEventInput = { id: string; draft: EventDraft }

const saveEventSchema = z.object({ id: z.string().min(1), draft: eventDraftSchema })

type SaveEventDeps = { events: EventRepository; badges: BadgeRepository }

/** Saves changes to an event, including Undo of an earlier change. Skipped days stay as they are. */
export const saveEvent =
  ({ events, badges }: SaveEventDeps) =>
  async (input: SaveEventInput): Promise<Result<void, CalendarError>> => {
    const parsed = saveEventSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { id, draft } = parsed.data
    const [existing, badgeList] = await Promise.all([events.findById(id), badges.listLive()])
    if (!existing || !badgeList.some((badge) => badge.id === draft.badgeId)) {
      return { ok: false, error: 'not-found' }
    }
    await events.update({ ...existing, ...draft })
    return { ok: true, value: undefined }
  }
