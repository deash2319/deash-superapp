import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import { nextSetNo } from '../domain/fitness-set-queue.entity'
import {
  isOpenWorkout,
  liftSetInputSchema,
  type LiftSet,
  type LiftSetInput,
} from '../domain/fitness-workout.entity'
import type { FitnessDeps } from './fitness.ports'

/** How far ahead of the server's clock a phone's time may be before it is not believed. */
const CLOCK_SLACK_MS = 5 * 60 * 1000

/**
 * A set to log. The phone gives it its own id and the time it was done, so a set sent again after
 * a dropped connection is saved once, and a set sent late keeps the time it was really done.
 */
export type LogSetInput = LiftSetInput & { workoutId: string; id?: string; doneAt?: Date }

/** The phone's time when it is believable (after the workout started, not in the future). */
const doneAtFor = (claimed: Date | undefined, startedAt: Date, now: Date) => {
  if (!claimed || Number.isNaN(claimed.getTime())) return now
  if (claimed.getTime() > now.getTime() + CLOCK_SLACK_MS) return now
  return claimed < startedAt ? startedAt : claimed
}

/**
 * Logs a set just done in the person's open workout; it takes the next set number. Sending the
 * same set (same id) again returns the one already saved.
 */
export const logSet =
  ({ workouts, liftSets, exercises, personId, newId, now }: FitnessDeps) =>
  async (input: LogSetInput): Promise<Result<LiftSet, FitnessError>> => {
    const parsed = liftSetInputSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const workout = await workouts.findById(input.workoutId)
    if (!workout || workout.personId !== personId) return { ok: false, error: 'not-found' }

    const already = input.id ? await liftSets.findById(input.id) : null
    if (already) {
      return already.workoutId === workout.id
        ? { ok: true, value: already }
        : { ok: false, error: 'invalid-input' }
    }
    if (!isOpenWorkout(workout)) return { ok: false, error: 'no-open-workout' }
    if (!(await exercises.findById(parsed.data.exerciseId))) {
      return { ok: false, error: 'not-found' }
    }

    const set: LiftSet = {
      id: input.id ?? newId(),
      workoutId: workout.id,
      ...parsed.data,
      setNo: nextSetNo(await liftSets.list(), workout.id, parsed.data.exerciseId),
      doneAt: doneAtFor(input.doneAt, workout.startedAt, now()),
    }
    await liftSets.save(set)
    return { ok: true, value: set }
  }
