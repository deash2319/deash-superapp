import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import { bodyWeightNear } from '../domain/fitness-body-weight.entity'
import { calorieAsk, calorieEstimateSchema } from '../domain/fitness-coach.entity'
import { setsOf, type Workout } from '../domain/fitness-workout.entity'
import type { CoachDeps } from './fitness.ports'

/** The workout with its new figure, and the coach's one-line reason for it. */
export type CalorieResult = { workout: Workout; note: string }

/**
 * Asks the coach for active calories burnt from what was actually done, and saves the figure marked as
 * the coach's. The person can still type over it.
 */
export const estimateCalories =
  ({
    coach,
    workouts,
    liftSets,
    cardioEntries,
    exercises,
    bodyWeights,
    personId,
    now,
  }: CoachDeps) =>
  async (workoutId: string): Promise<Result<CalorieResult, FitnessError>> => {
    const workout = await workouts.findById(workoutId)
    if (!workout || workout.personId !== personId) return { ok: false, error: 'not-found' }

    const [allSets, myWorkouts, cardio, allExercises, weights] = await Promise.all([
      liftSets.list(),
      workouts.list(),
      cardioEntries.list(),
      exercises.list(),
      bodyWeights.list(),
    ])
    const sets = setsOf(
      allSets,
      myWorkouts.filter((w) => w.personId === personId),
    )
    const weight = bodyWeightNear(
      weights.filter((w) => w.personId === personId),
      workout.endedAt ?? now(),
    )
    const ask = calorieAsk({
      workout,
      sets: sets.filter((set) => set.workoutId === workoutId),
      history: sets,
      cardio: cardio.filter((entry) => entry.workoutId === workoutId),
      exercises: allExercises,
      bodyWeightKg: weight?.weightKg ?? null,
      now: now(),
    })
    const reply = await coach.estimateCalories(ask)
    if (!reply.ok) return reply
    const estimate = calorieEstimateSchema.safeParse(reply.value)
    if (!estimate.success) return { ok: false, error: 'coach-failed' }

    const updated: Workout = { ...workout, calories: { kcal: estimate.data.kcal, source: 'ai' } }
    await workouts.save(updated)
    return { ok: true, value: { workout: updated, note: estimate.data.note } }
  }
