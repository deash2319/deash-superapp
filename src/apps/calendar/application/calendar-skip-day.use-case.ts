import { z } from 'zod'
import type { Result } from '@/lib/result'
import type { CalendarError } from '../domain/calendar.constants'
import type { EventRepository } from './calendar-event.repository'

/**
 * One day of a repeating event, as the local `YYYY-MM-DD` the phone shows. The browser works it
 * out, because only it knows which day "today" is where you are.
 */
export type OccurrenceInput = { id: string; day: string }

export const occurrenceSchema = z.object({
  id: z.string().min(1),
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
})

type SkipDayDeps = { events: EventRepository }

/** "Delete this one": removes one day from a repeating event; the rest of the series stays. */
export const skipDay =
  ({ events }: SkipDayDeps) =>
  async (input: OccurrenceInput): Promise<Result<void, CalendarError>> => {
    const parsed = occurrenceSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const event = await events.findById(parsed.data.id)
    if (!event) return { ok: false, error: 'not-found' }
    const skippedDates = Array.from(new Set([...event.skippedDates, parsed.data.day]))
    await events.update({ ...event, skippedDates })
    return { ok: true, value: undefined }
  }
