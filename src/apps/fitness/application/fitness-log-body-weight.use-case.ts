import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import {
  bodyWeightDraftSchema,
  type BodyWeight,
  type BodyWeightDraft,
} from '../domain/fitness-body-weight.entity'
import type { FitnessDeps } from './fitness.ports'

/** Logs a weigh-in. A second one on the same day replaces the first. */
export const logBodyWeight =
  ({ bodyWeights, personId, newId }: FitnessDeps) =>
  async (draft: BodyWeightDraft): Promise<Result<BodyWeight, FitnessError>> => {
    const parsed = bodyWeightDraftSchema.safeParse(draft)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const sameDay = (await bodyWeights.list()).find(
      (w) => w.personId === personId && w.measuredOn === parsed.data.measuredOn,
    )
    const weight: BodyWeight = { id: sameDay?.id ?? newId(), personId, ...parsed.data }
    await bodyWeights.save(weight)
    return { ok: true, value: weight }
  }
