import type { Result } from '@/lib/result'
import type { AlignerError } from '../domain/aligner.constants'
import {
  treatmentSettingsSchema,
  type Treatment,
  type TreatmentSettings,
} from '../domain/aligner-treatment.entity'
import type { TreatmentRepository } from './aligner-treatment.repository'

type UpdateTreatmentDeps = { treatments: TreatmentRepository }

/** Saves the dates and numbers from Settings. */
export const updateTreatment =
  ({ treatments }: UpdateTreatmentDeps) =>
  async (settings: TreatmentSettings): Promise<Result<Treatment, AlignerError>> => {
    const parsed = treatmentSettingsSchema.safeParse(settings)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const current = await treatments.findCurrent()
    if (!current) return { ok: false, error: 'no-treatment' }

    const treatment = { ...current, ...parsed.data }
    await treatments.save(treatment)
    return { ok: true, value: treatment }
  }
