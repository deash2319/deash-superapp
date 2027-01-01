import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import { bodyWeightNear } from '../domain/fitness-body-weight.entity'
import { cardioCalories } from '../domain/fitness-calories.entity'
import { isFinishedSpan } from '../domain/fitness-revision.entity'
import {
  cardioInputSchema,
  cardioName,
  type CardioEntry,
  type CardioInput,
  type Workout,
} from '../domain/fitness-workout.entity'
import type { FitnessDeps } from './fitness.ports'

export type CardioRevision = { workoutId: string; cardio: CardioInput }

/** Whether two entries would burn the same, so a new note leaves the figure alone. */
const isSameEffort = (a: CardioEntry, b: CardioEntry) =>
  a.activity === b.activity &&
  a.durationSeconds === b.durationSeconds &&
  a.distanceMeters === b.distanceMeters &&
  (a.intensity ?? null) === (b.intensity ?? null) &&
  (a.activePercent ?? 100) === (b.activePercent ?? 100)

/** A session's name follows its activity, but one it was given stays until the activity changes. */
const nameFor = (workout: Workout, old: CardioEntry, entry: CardioEntry) =>
  cardioName(old) === cardioName(entry) ? workout.name : cardioName(entry)

/**
 * Corrects a cardio session already logged, any part of it. A figure from the formula is worked
 * out again when the effort or the time changes; one typed in or from the coach stays.
 */
export const reviseCardio =
  ({ workouts, cardioEntries, bodyWeights, personId, now }: FitnessDeps) =>
  async ({ workoutId, cardio }: CardioRevision): Promise<Result<Workout, FitnessError>> => {
    const parsed = cardioInputSchema.safeParse(cardio)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { note, endedAt: claimed, ...effort } = parsed.data

    const workout = await workouts.findById(workoutId)
    if (!workout || workout.personId !== personId) return { ok: false, error: 'not-found' }
    if (workout.kind !== 'cardio' || !workout.endedAt) return { ok: false, error: 'invalid-input' }
    const endedAt = claimed ?? workout.endedAt
    const startedAt = new Date(endedAt.getTime() - effort.durationSeconds * 1000)
    if (!isFinishedSpan(startedAt, endedAt, now())) return { ok: false, error: 'invalid-input' }

    const old = (await cardioEntries.list()).find((entry) => entry.workoutId === workoutId)
    if (!old) return { ok: false, error: 'not-found' }
    const entry: CardioEntry = { id: old.id, workoutId, ...effort }
    await cardioEntries.save(entry)

    const isSame = isSameEffort(old, entry) && endedAt.getTime() === workout.endedAt.getTime()
    const weight =
      !isSame && workout.calories?.source === 'formula'
        ? bodyWeightNear(
            (await bodyWeights.list()).filter((w) => w.personId === personId),
            endedAt,
          )
        : null
    const revised: Workout = {
      ...workout,
      name: nameFor(workout, old, entry),
      startedAt,
      endedAt,
      note,
      calories: weight
        ? { kcal: cardioCalories(weight.weightKg, entry), source: 'formula' }
        : workout.calories,
    }
    await workouts.save(revised)
    return { ok: true, value: revised }
  }
