import type { Result } from '@/lib/result'
import type { CalendarEvent } from '../domain/calendar-event.entity'
import type { CalendarError } from '../domain/calendar.constants'
import type { EventRepository } from './calendar-event.repository'

type ChangeEventDeps = { events: EventRepository }

/** What to save, worked out from the event as it is now, or why not to. */
type Change = (stored: CalendarEvent) => Result<CalendarEvent, CalendarError>

/** Once more is enough for two people; twice in a row, the person should see what is going on. */
const ATTEMPTS = 2

/**
 * Changes one event without writing over a save that lands between reading it and writing it. When
 * that happens the change is worked out again on the newer event, once; after that it answers
 * `changed-meanwhile`. Every use case that updates an event goes through here.
 */
export const changeEvent =
  ({ events }: ChangeEventDeps) =>
  async (id: string, change: Change): Promise<Result<void, CalendarError>> => {
    for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
      const stored = await events.findById(id)
      if (!stored) return { ok: false, error: 'not-found' }
      const changed = change(stored)
      if (!changed.ok) return changed
      const isKept = await events.update({ ...changed.value, version: stored.version })
      if (isKept) return { ok: true, value: undefined }
    }
    return { ok: false, error: 'changed-meanwhile' }
  }
