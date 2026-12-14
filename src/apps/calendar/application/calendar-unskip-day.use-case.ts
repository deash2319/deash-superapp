import type { Result } from '@/lib/result'
import type { CalendarError } from '../domain/calendar.constants'
import type { EventRepository } from './calendar-event.repository'
import { occurrenceSchema, type OccurrenceInput } from './calendar-skip-day.use-case'

type UnskipDayDeps = { events: EventRepository }

/** Undo for "delete this one": puts the day back into the series. */
export const unskipDay =
  ({ events }: UnskipDayDeps) =>
  async (input: OccurrenceInput): Promise<Result<void, CalendarError>> => {
    const parsed = occurrenceSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const event = await events.findById(parsed.data.id)
    if (!event) return { ok: false, error: 'not-found' }
    const skippedDates = event.skippedDates.filter((key) => key !== parsed.data.day)
    await events.update({ ...event, skippedDates })
    return { ok: true, value: undefined }
  }
