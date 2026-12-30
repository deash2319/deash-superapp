import { z } from 'zod'
import type { Result } from '@/lib/result'
import { eventSnapshotSchema, isSameDraft } from '../domain/calendar-edit.entity'
import { draftOf, eventDraftSchema, type EventDraft } from '../domain/calendar-event.entity'
import type { CalendarError } from '../domain/calendar.constants'
import { changeEvent } from './calendar-change-event.use-case'
import type { EventRepository } from './calendar-event.repository'

export type MoveSeriesInput = {
  id: string
  /** The series on its new days and times (`movedSeries`), and the days taken out of it there. */
  draft: EventDraft
  skippedDates: readonly string[]
  /** Both as the screen showed them. If they are no longer that, nothing is saved. */
  was: EventDraft
  wasSkipped: readonly string[]
}

const dayKeys = z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(5000)

const moveSeriesSchema = z.object({
  id: z.string().min(1),
  draft: eventDraftSchema,
  skippedDates: dayKeys,
  was: eventSnapshotSchema,
  wasSkipped: dayKeys,
})

type MoveSeriesDeps = { events: EventRepository }

const isSameDays = (a: readonly string[], b: readonly string[]) =>
  [...new Set(a)].sort().join() === [...new Set(b)].sort().join()

/**
 * Moves every repeat, past ones too, with the days taken out of the series: those have to move
 * along, or a cancelled day would come back. Undo is the same change the other way.
 */
export const moveSeries =
  ({ events }: MoveSeriesDeps) =>
  async (input: MoveSeriesInput): Promise<Result<void, CalendarError>> => {
    const parsed = moveSeriesSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { id, draft, skippedDates, was, wasSkipped } = parsed.data
    return changeEvent({ events })(id, (stored) =>
      isSameDraft(draftOf(stored), was) && isSameDays(stored.skippedDates, wasSkipped)
        ? { ok: true, value: { ...stored, ...draft, skippedDates } }
        : { ok: false, error: 'changed-meanwhile' },
    )
  }
