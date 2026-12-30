import type { Result } from '@/lib/result'
import type { CalendarError } from '../domain/calendar.constants'
import { changeEvent } from './calendar-change-event.use-case'
import type { EventRepository } from './calendar-event.repository'
import { occurrenceSchema, type OccurrenceInput } from './calendar-skip-day.use-case'

type UnskipDayDeps = { events: EventRepository }

/** Undo for "delete this one": puts the day back into the series. */
export const unskipDay =
  ({ events }: UnskipDayDeps) =>
  async (input: OccurrenceInput): Promise<Result<void, CalendarError>> => {
    const parsed = occurrenceSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { id, day } = parsed.data
    return changeEvent({ events })(id, (event) => ({
      ok: true,
      value: { ...event, skippedDates: event.skippedDates.filter((key) => key !== day) },
    }))
  }
