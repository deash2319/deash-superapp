import type { Result } from '@/lib/result'
import type { MacrosError } from '../domain/macros.constants'
import { dayMarkInputSchema, type DayMarkInput } from '../domain/macros-day-mark.entity'
import type { DayMarkRepository } from './macros-day-mark.repository'

type MarkDayDeps = { marks: DayMarkRepository; personId: string }

/**
 * Marks a meal as skipped, or a day as complete or left out, and takes a mark back. Nothing is
 * logged as eaten, so totals and recent foods never see it.
 */
export const markDay =
  ({ marks, personId }: MarkDayDeps) =>
  async (input: DayMarkInput): Promise<Result<void, MacrosError>> => {
    const parsed = dayMarkInputSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { day, meal, said } = parsed.data
    if (said === null) await marks.clear(personId, day, meal)
    else await marks.set({ personId, day, meal, said })
    return { ok: true, value: undefined }
  }
