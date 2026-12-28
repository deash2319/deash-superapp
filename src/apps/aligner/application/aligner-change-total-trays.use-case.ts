import type { Result } from '@/lib/result'
import type { AlignerError } from '../domain/aligner.constants'
import { resizeTreatment, type Treatment } from '../domain/aligner-treatment.entity'
import type { TreatmentRepository } from './aligner-treatment.repository'

type ChangeTotalTraysDeps = { treatments: TreatmentRepository }

/** Adds trays (positive `by`) or removes them, never below the tray in use. */
export const changeTotalTrays =
  ({ treatments }: ChangeTotalTraysDeps) =>
  async (by: number): Promise<Result<Treatment, AlignerError>> => {
    if (!Number.isInteger(by)) return { ok: false, error: 'invalid-input' }
    const current = await treatments.findCurrent()
    if (!current) return { ok: false, error: 'no-treatment' }

    const treatment = resizeTreatment(current, by)
    await treatments.save(treatment)
    return { ok: true, value: treatment }
  }
