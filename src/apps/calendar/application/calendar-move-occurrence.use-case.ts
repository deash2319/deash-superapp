import { z } from 'zod'
import type { Result } from '@/lib/result'
import { eventSnapshotSchema, isSameDraft } from '../domain/calendar-edit.entity'
import { draftOf, eventDraftSchema, type EventDraft } from '../domain/calendar-event.entity'
import type { CalendarError } from '../domain/calendar.constants'
import { addEvent } from './calendar-add-event.use-case'
import type { BadgeRepository } from './calendar-badge.repository'
import { changeEvent } from './calendar-change-event.use-case'
import type { EventRepository } from './calendar-event.repository'
import { occurrenceSchema, type OccurrenceInput } from './calendar-skip-day.use-case'
import { unskipDay } from './calendar-unskip-day.use-case'
import type { Clock } from './calendar.ports'

export type MoveOccurrenceInput = OccurrenceInput & {
  /** The id the moved one gets: it becomes an event of its own. */
  copyId: string
  /** The moved one, with its new day and time. */
  draft: EventDraft
  /** The series as the screen showed it. */
  was: EventDraft
}

const moveOccurrenceSchema = occurrenceSchema.extend({
  copyId: z.string().min(1),
  draft: eventDraftSchema.refine(({ recurrence }) => recurrence === null, {
    message: 'Only one day of a repeat moves.',
  }),
  was: eventSnapshotSchema,
})

type MoveOccurrenceDeps = {
  events: EventRepository
  badges: BadgeRepository
  userId: string
  now: Clock
}

/**
 * Moves one day of a repeat (ADR-0027): adds it as a one-off, then takes its day out of the series.
 * The copy comes first, so nothing is ever missing; if the day can't be taken out, it goes again.
 */
export const moveOccurrence =
  ({ events, badges, userId, now }: MoveOccurrenceDeps) =>
  async (input: MoveOccurrenceInput): Promise<Result<void, CalendarError>> => {
    const parsed = moveOccurrenceSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { id, day, copyId, draft, was } = parsed.data

    const added = await addEvent({ events, badges, userId, now })({ id: copyId, draft })
    if (!added.ok) return added
    try {
      const skipped = await changeEvent({ events })(id, (series) =>
        isSameDraft(draftOf(series), was) && !series.skippedDates.includes(day)
          ? { ok: true, value: { ...series, skippedDates: [...series.skippedDates, day] } }
          : { ok: false, error: 'changed-meanwhile' },
      )
      if (!skipped.ok) await events.softDelete([copyId])
      return skipped
    } catch (error) {
      await events.softDelete([copyId])
      throw error
    }
  }

export type PutBackOccurrenceInput = OccurrenceInput & {
  copyId: string
  /** The moved one as it was left. */
  was: EventDraft
}

const putBackSchema = occurrenceSchema.extend({
  copyId: z.string().min(1),
  was: eventSnapshotSchema,
})

/** Undo of `moveOccurrence`: the day goes back in the series, and the one-off goes. */
export const putBackOccurrence =
  ({ events }: Pick<MoveOccurrenceDeps, 'events'>) =>
  async (input: PutBackOccurrenceInput): Promise<Result<void, CalendarError>> => {
    const parsed = putBackSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { id, day, copyId, was } = parsed.data
    const copy = await events.findById(copyId)
    if (!copy) return { ok: false, error: 'not-found' }
    // What the other person did to the moved one would be lost with it.
    if (!isSameDraft(draftOf(copy), was)) return { ok: false, error: 'changed-meanwhile' }
    const back = await unskipDay({ events })({ id, day })
    if (back.ok) await events.softDelete([copyId])
    return back
  }
