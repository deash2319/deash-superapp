import type { Result } from '@/lib/result'
import { CARDIO_ACTIVITIES, type FitnessError } from '../domain/fitness.constants'
import { latestBodyWeight } from '../domain/fitness-body-weight.entity'
import { cardioCalories } from '../domain/fitness-calories.entity'
import {
  cardioInputSchema,
  type CardioEntry,
  type CardioInput,
  type Workout,
} from '../domain/fitness-workout.entity'
import type { FitnessDeps } from './fitness.ports'

/**
 * Logs a cardio session that just ended, with calories from its pace or activity and the newest
 * body weight. It is its own workout, so it can be logged while no lifting session is open.
 */
export const logCardio =
  ({ workouts, cardioEntries, bodyWeights, personId, newId, now }: FitnessDeps) =>
  async (input: CardioInput): Promise<Result<CardioEntry, FitnessError>> => {
    const parsed = cardioInputSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { note, ...cardio } = parsed.data
    const endedAt = now()
    const weight = latestBodyWeight(
      (await bodyWeights.list()).filter((w) => w.personId === personId),
    )
    const workout: Workout = {
      id: newId(),
      personId,
      kind: 'cardio',
      name: CARDIO_ACTIVITIES[cardio.activity].label,
      routineDayId: null,
      startedAt: new Date(endedAt.getTime() - cardio.durationSeconds * 1000),
      endedAt,
      note,
      calories: weight
        ? { kcal: cardioCalories(weight.weightKg, cardio), source: 'formula' }
        : null,
    }
    const entry: CardioEntry = { id: newId(), workoutId: workout.id, ...cardio }
    await workouts.save(workout)
    await cardioEntries.save(entry)
    return { ok: true, value: entry }
  }
