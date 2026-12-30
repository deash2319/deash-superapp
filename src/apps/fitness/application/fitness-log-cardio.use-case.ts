import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import { bodyWeightNear } from '../domain/fitness-body-weight.entity'
import { cardioCalories } from '../domain/fitness-calories.entity'
import {
  cardioInputSchema,
  cardioName,
  type CardioEntry,
  type CardioInput,
  type Workout,
} from '../domain/fitness-workout.entity'
import type { FitnessDeps } from './fitness.ports'

/** How far ahead of the server's clock a phone's time may be before it is not believed. */
const CLOCK_SLACK_MS = 5 * 60 * 1000

/**
 * Logs a cardio session that just ended, or one from earlier when `endedAt` is given, with active
 * calories from its pace or intensity and the body weight nearest that day. It is its own workout, so it can be logged while no lifting session is open.
 */
export const logCardio =
  ({ workouts, cardioEntries, bodyWeights, personId, newId, now }: FitnessDeps) =>
  async (input: CardioInput): Promise<Result<CardioEntry, FitnessError>> => {
    const parsed = cardioInputSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { note, endedAt: claimed, ...cardio } = parsed.data
    const loggedAt = now()
    if (claimed && claimed.getTime() > loggedAt.getTime() + CLOCK_SLACK_MS) {
      return { ok: false, error: 'invalid-input' }
    }
    const endedAt = claimed && claimed < loggedAt ? claimed : loggedAt
    const weight = bodyWeightNear(
      (await bodyWeights.list()).filter((w) => w.personId === personId),
      endedAt,
    )
    const workout: Workout = {
      id: newId(),
      personId,
      kind: 'cardio',
      name: cardioName(cardio),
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
