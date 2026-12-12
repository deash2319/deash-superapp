import type { Result } from '@/lib/result'
import type { AlignerError } from '../domain/aligner.constants'
import {
  treatmentSettingsSchema,
  type Treatment,
  type TreatmentSettings,
} from '../domain/aligner-treatment.entity'
import type { NewId } from './aligner.ports'
import type { TreatmentRepository } from './aligner-treatment.repository'

type StartTreatmentDeps = { treatments: TreatmentRepository; newId: NewId; wearerId: string }

/** First-time setup: starts tracking a treatment from the numbers the wearer entered. */
export const startTreatment =
  ({ treatments, newId, wearerId }: StartTreatmentDeps) =>
  async (settings: TreatmentSettings): Promise<Result<Treatment, AlignerError>> => {
    const parsed = treatmentSettingsSchema.safeParse(settings)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    if (await treatments.findCurrent()) return { ok: false, error: 'already-started' }

    const treatment: Treatment = { id: newId(), wearerId, ...parsed.data }
    await treatments.save(treatment)
    return { ok: true, value: treatment }
  }
