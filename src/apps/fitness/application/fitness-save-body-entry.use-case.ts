import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import {
  bodyCheckSchema,
  type BodyCheck,
  type BodyEntry,
} from '../domain/fitness-body-entry.entity'
import { toDayKey } from '../domain/fitness-day.entity'
import { injuryAreaOf } from '../domain/fitness-muscle.entity'
import type { FitnessDeps } from './fitness.ports'

/**
 * Saves how the body felt on a day, replacing that day's check-in if there is one, with an injury
 * for everything the person wants training to work around.
 */
export const saveBodyEntry =
  ({ bodyEntries, personId, newId, now }: FitnessDeps) =>
  async (check: BodyCheck): Promise<Result<BodyEntry, FitnessError>> => {
    const parsed = bodyCheckSchema.safeParse(check)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { feltOn, marks, injuries } = parsed.data
    // A day ahead is allowed for: the phone's day can be the server's tomorrow.
    const tomorrow = now()
    tomorrow.setDate(tomorrow.getDate() + 1)
    if (feltOn > toDayKey(tomorrow)) return { ok: false, error: 'invalid-input' }
    const entry: BodyEntry = { id: newId(), personId, feltOn, marks }
    await bodyEntries.save(
      entry,
      injuries.map(({ part, side, level }) => ({
        id: newId(),
        personId,
        area: injuryAreaOf(part),
        side,
        level,
        note: '',
        startedOn: feltOn,
        healedOn: null,
      })),
    )
    return { ok: true, value: entry }
  }
