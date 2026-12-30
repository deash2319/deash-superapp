import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import { bodyWeightNear } from '../domain/fitness-body-weight.entity'
import { liftingCalories, liftingMet } from '../domain/fitness-calories.entity'
import { knownEfforts } from '../domain/fitness-effort.entity'
import {
  isFinishedSpan,
  liftRevisionSchema,
  movedSetTime,
  type LiftRevision,
} from '../domain/fitness-revision.entity'
import { nextSetNo } from '../domain/fitness-set-queue.entity'
import {
  setsOf,
  workoutMinutes,
  type LiftSet,
  type Workout,
} from '../domain/fitness-workout.entity'
import type { FitnessDeps } from './fitness.ports'

/**
 * Corrects a finished lifting workout: its name, its times, and its sets, changed, added or taken
 * out. A figure from the formula is worked out again when the times or how hard the sets were
 * change; one typed in or from the coach stays. Separate from `logSet`, which refuses finished workouts because the phone's set
 * queue counts on that (ADR-0016).
 */
export const reviseLifting =
  ({ workouts, liftSets, exercises, bodyWeights, personId, now }: FitnessDeps) =>
  async (input: LiftRevision): Promise<Result<Workout, FitnessError>> => {
    const parsed = liftRevisionSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { workoutId, name, startedAt, endedAt, sets, removedSetIds } = parsed.data

    const workout = await workouts.findById(workoutId)
    if (!workout || workout.personId !== personId) return { ok: false, error: 'not-found' }
    if (!workout.endedAt) return { ok: false, error: 'workout-open' }
    if (workout.kind !== 'lift' || !isFinishedSpan(startedAt, endedAt, now())) {
      return { ok: false, error: 'invalid-input' }
    }

    const [allSets, allExercises] = await Promise.all([liftSets.list(), exercises.list()])
    const mine = allSets.filter((set) => set.workoutId === workoutId)
    const mineById = new Map(mine.map((set) => [set.id, set]))
    if (removedSetIds.some((id) => !mineById.has(id))) return { ok: false, error: 'not-found' }
    if (sets.some(({ id }) => allSets.some((set) => set.id === id) && !mineById.has(id))) {
      return { ok: false, error: 'invalid-input' }
    }
    const known = new Set(allExercises.map((exercise) => exercise.id))
    if (sets.some((set) => !known.has(set.exerciseId))) return { ok: false, error: 'not-found' }

    const hasMoved =
      startedAt.getTime() !== workout.startedAt.getTime() ||
      endedAt.getTime() !== workout.endedAt.getTime()
    const changes = new Map(sets.map((set) => [set.id, set]))
    const removed = new Set(removedSetIds)
    const kept = mine
      .filter((set) => !removed.has(set.id))
      .map((set): LiftSet => ({
        ...set,
        ...changes.get(set.id),
        // The exercise of a set never changes, only what was done.
        exerciseId: set.exerciseId,
        doneAt: hasMoved ? movedSetTime(set.doneAt, workout, { startedAt, endedAt }) : set.doneAt,
      }))
    const added = sets
      .filter((set) => !mineById.has(set.id))
      .reduce<LiftSet[]>(
        (list, set) => [
          ...list,
          {
            ...set,
            workoutId,
            setNo: nextSetNo([...kept, ...list], workoutId, set.exerciseId),
            doneAt: endedAt,
          },
        ],
        [],
      )
    const toSave = [...(hasMoved ? kept : kept.filter((set) => changes.has(set.id))), ...added]
    await Promise.all([
      ...toSave.map((set) => liftSets.save(set)),
      ...removedSetIds.map((id) => liftSets.remove(id)),
    ])

    const moved = { ...workout, name, startedAt, endedAt }
    const others = setsOf(
      allSets,
      (await workouts.list()).filter((w) => w.personId === personId && w.id !== workoutId),
    )
    const after = [...kept, ...added]
    const efforts = knownEfforts(after, [...others, ...after])
    const isHarderOrEasier =
      liftingMet(efforts) !== liftingMet(knownEfforts(mine, [...others, ...mine]))
    const weight =
      (hasMoved || isHarderOrEasier) && workout.calories?.source === 'formula'
        ? bodyWeightNear(
            (await bodyWeights.list()).filter((w) => w.personId === personId),
            endedAt,
          )
        : null
    const revised: Workout = weight
      ? {
          ...moved,
          calories: {
            kcal: liftingCalories(weight.weightKg, workoutMinutes(moved, endedAt), efforts),
            source: 'formula',
          },
        }
      : moved
    // Last, so Macros is told the new figure only once the sets are in (ADR-0017).
    await workouts.save(revised)
    return { ok: true, value: revised }
  }
