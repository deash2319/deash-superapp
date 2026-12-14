import type { Result } from '@/lib/result'
import type { CalendarError } from '../domain/calendar.constants'
import { eventIdsSchema } from './calendar-delete-events.use-case'
import type { SeenRepository } from './calendar-seen.repository'

type MarkSeenDeps = { seen: SeenRepository }

/** "Acknowledge all" in the new-events sheet: these stop showing as new for this person. */
export const markSeen =
  ({ seen }: MarkSeenDeps) =>
  async (ids: readonly string[]): Promise<Result<void, CalendarError>> => {
    const parsed = eventIdsSchema.safeParse(ids)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    await seen.markSeen(parsed.data)
    return { ok: true, value: undefined }
  }
