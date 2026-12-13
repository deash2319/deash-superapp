import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import { injuryDraftSchema, type Injury, type InjuryDraft } from '../domain/fitness-injury.entity'
import type { FitnessDeps } from './fitness.ports'

/** Records an injury (`id` null), or updates one, for example when it has healed. */
export const saveInjury =
  ({ injuries, personId, newId }: FitnessDeps) =>
  async ({
    id,
    draft,
  }: {
    id: string | null
    draft: InjuryDraft
  }): Promise<Result<Injury, FitnessError>> => {
    const parsed = injuryDraftSchema.safeParse(draft)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const existing = id ? await injuries.findById(id) : null
    if (id && existing?.personId !== personId) return { ok: false, error: 'not-found' }
    const injury: Injury = { id: existing?.id ?? newId(), personId, ...parsed.data }
    await injuries.save(injury)
    return { ok: true, value: injury }
  }
