import { z } from 'zod'
import type { Result } from '@/lib/result'
import { eventDraftSchema, type EventDraft } from '../domain/calendar-event.entity'
import type { CalendarError } from '../domain/calendar.constants'
import type { BadgeRepository } from './calendar-badge.repository'
import type { EventRepository } from './calendar-event.repository'
import type { Clock } from './calendar.ports'

/** The browser picks the id, so the event it shows straight away is the one that gets saved. */
export type AddEventInput = { id: string; draft: EventDraft }

const addEventSchema = z.object({ id: z.string().min(1), draft: eventDraftSchema })

type AddEventDeps = {
  events: EventRepository
  badges: BadgeRepository
  userId: string
  now: Clock
}

/** Adds an event from the quick-add box, smart add or the event sheet. */
export const addEvent =
  ({ events, badges, userId, now }: AddEventDeps) =>
  async (input: AddEventInput): Promise<Result<void, CalendarError>> => {
    const parsed = addEventSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { id, draft } = parsed.data
    const badgeList = await badges.listLive()
    if (!badgeList.some((badge) => badge.id === draft.badgeId)) {
      return { ok: false, error: 'not-found' }
    }
    await events.add({ ...draft, id, skippedDates: [], createdBy: userId, createdAt: now() })
    return { ok: true, value: undefined }
  }
