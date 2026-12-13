import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import { repMaxDraftSchema, type RepMax, type RepMaxDraft } from '../domain/fitness-rep-max.entity'
import type { FitnessDeps } from './fitness.ports'

/** Records a tested max (`id` null), or corrects one. Routines work out weights from these. */
export const saveRepMax =
  ({ repMaxes, exercises, personId, newId }: FitnessDeps) =>
  async ({
    id,
    draft,
  }: {
    id: string | null
    draft: RepMaxDraft
  }): Promise<Result<RepMax, FitnessError>> => {
    const parsed = repMaxDraftSchema.safeParse(draft)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    if (!(await exercises.findById(parsed.data.exerciseId))) {
      return { ok: false, error: 'not-found' }
    }
    const existing = id ? await repMaxes.findById(id) : null
    if (id && existing?.personId !== personId) return { ok: false, error: 'not-found' }
    const max: RepMax = { id: existing?.id ?? newId(), personId, ...parsed.data }
    await repMaxes.save(max)
    return { ok: true, value: max }
  }
