import type { Result } from '@/lib/result'
import type { AlignerError } from '../domain/aligner.constants'
import {
  outBreakTimesSchema,
  type OutBreak,
  type OutBreakTimes,
} from '../domain/aligner-out-break.entity'
import type { NewId } from './aligner.ports'
import type { OutBreakRepository } from './aligner-out-break.repository'
import type { TreatmentRepository } from './aligner-treatment.repository'

type SaveOutBreakDeps = {
  treatments: TreatmentRepository
  outBreaks: OutBreakRepository
  newId: NewId
}

/** A past break: `id` null adds a missed one, an id corrects that break's times. */
export type OutBreakEntry = { id: string | null; times: OutBreakTimes }

/** Adds a break that was missed, or corrects one, from times entered by hand. */
export const saveOutBreak =
  ({ treatments, outBreaks, newId }: SaveOutBreakDeps) =>
  async ({ id, times }: OutBreakEntry): Promise<Result<OutBreak, AlignerError>> => {
    const parsed = outBreakTimesSchema.safeParse(times)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const treatment = await treatments.findCurrent()
    if (!treatment) return { ok: false, error: 'no-treatment' }

    const existing = id ? await outBreaks.findById(id) : null
    if (id && !existing) return { ok: false, error: 'not-found' }
    const outBreak: OutBreak = existing
      ? { ...existing, ...parsed.data }
      : { id: newId(), treatmentId: treatment.id, ...parsed.data }
    await outBreaks.save(outBreak)
    return { ok: true, value: outBreak }
  }
