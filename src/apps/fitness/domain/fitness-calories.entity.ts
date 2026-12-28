import { CARDIO_ACTIVITIES, LIFTING_MET, MAX_WORKOUT_KCAL } from './fitness.constants'
import type { CardioEntry } from './fitness-workout.entity'

/** kcal = MET × body weight in kg × hours: the Compendium's standard estimate, up to the most a workout holds. */
const kcal = (met: number, bodyWeightKg: number, seconds: number) =>
  Math.min(MAX_WORKOUT_KCAL, Math.round(met * bodyWeightKg * (seconds / 3600)))

/** Running costs more the faster it is; about 1 MET per km/h between 8 and 13 km/h. */
const runMet = (entry: Pick<CardioEntry, 'durationSeconds' | 'distanceMeters'>) => {
  if (!entry.distanceMeters) return CARDIO_ACTIVITIES.run.met
  const kmh = entry.distanceMeters / 1000 / (entry.durationSeconds / 3600)
  return Math.min(16, Math.max(6, kmh * 1.03))
}

/** A rough figure from time alone; the AI coach can refine it with the exercises done. */
export const liftingCalories = (bodyWeightKg: number, minutes: number) =>
  kcal(LIFTING_MET, bodyWeightKg, minutes * 60)

export const cardioCalories = (
  bodyWeightKg: number,
  entry: Pick<CardioEntry, 'activity' | 'durationSeconds' | 'distanceMeters'>,
) => {
  const met = entry.activity === 'run' ? runMet(entry) : CARDIO_ACTIVITIES[entry.activity].met
  return kcal(met, bodyWeightKg, entry.durationSeconds)
}
