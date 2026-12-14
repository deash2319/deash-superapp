import type { Result } from '@/lib/result'
import type { AlignerError } from '../domain/aligner.constants'
import { extendTray, type Treatment } from '../domain/aligner-treatment.entity'
import type { TreatmentRepository } from './aligner-treatment.repository'

type KeepTrayLongerDeps = { treatments: TreatmentRepository }

/** Wears the tray in use one more week before the next change. */
export const keepTrayLonger =
  ({ treatments }: KeepTrayLongerDeps) =>
  async (): Promise<Result<Treatment, AlignerError>> => {
    const current = await treatments.findCurrent()
    if (!current) return { ok: false, error: 'no-treatment' }

    const treatment = extendTray(current)
    await treatments.save(treatment)
    return { ok: true, value: treatment }
  }
