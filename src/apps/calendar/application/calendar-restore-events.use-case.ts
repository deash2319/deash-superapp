import type { Result } from '@/lib/result'
import type { CalendarError } from '../domain/calendar.constants'
import { eventIdsSchema } from './calendar-delete-events.use-case'
import type { EventRepository } from './calendar-event.repository'

type RestoreEventsDeps = { events: EventRepository }

/** Undo for a delete: clears the deleted flag, so the same rows come back. */
export const restoreEvents =
  ({ events }: RestoreEventsDeps) =>
  async (ids: readonly string[]): Promise<Result<void, CalendarError>> => {
    const parsed = eventIdsSchema.safeParse(ids)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    await events.restore(parsed.data)
    return { ok: true, value: undefined }
  }
