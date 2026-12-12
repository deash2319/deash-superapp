import type { Result } from '@/lib/result'
import type { AlignerError } from '../domain/aligner.constants'
import { advanceTray, type Treatment } from '../domain/aligner-treatment.entity'
import type { TreatmentRepository } from './aligner-treatment.repository'

type StartNextTrayDeps = { treatments: TreatmentRepository }

/** Moves to the next tray, starting from now. */
export const startNextTray =
  ({ treatments }: StartNextTrayDeps) =>
  async (now: Date): Promise<Result<Treatment, AlignerError>> => {
    const current = await treatments.findCurrent()
    if (!current) return { ok: false, error: 'no-treatment' }

    const treatment = advanceTray(current, now)
    await treatments.save(treatment)
    return { ok: true, value: treatment }
  }
