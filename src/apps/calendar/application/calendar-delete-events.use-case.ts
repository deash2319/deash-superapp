import { z } from 'zod'
import type { Result } from '@/lib/result'
import type { CalendarError } from '../domain/calendar.constants'
import type { EventRepository } from './calendar-event.repository'

/** Ids of whole events, every repeat included. */
export const eventIdsSchema = z.array(z.string().min(1)).min(1).max(500)

type DeleteEventsDeps = { events: EventRepository }

/** Deletes whole events. Rows are only marked deleted (ADR-0003), which is what makes Undo work. */
export const deleteEvents =
  ({ events }: DeleteEventsDeps) =>
  async (ids: readonly string[]): Promise<Result<void, CalendarError>> => {
    const parsed = eventIdsSchema.safeParse(ids)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    await events.softDelete(parsed.data)
    return { ok: true, value: undefined }
  }
