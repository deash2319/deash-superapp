import { z } from 'zod'
import {
  CALORIE_SOURCES,
  CARDIO_ACTIVITY_KEYS,
  MAX_HOLD_SECONDS,
  MAX_WORKOUT_KCAL,
  NOTE_MAX_LENGTH,
  type CalorieSource,
  type CardioActivity,
  type WorkoutKind,
} from './fitness.constants'

export type Calories = { kcal: number; source: CalorieSource }

/** One visit to the gym or one cardio session. `endedAt` is null while it is going. */
export type Workout = {
  id: string
  personId: string
  kind: WorkoutKind
  /** The routine day's name, such as "Push day", or what the person called it. */
  name: string
  routineDayId: string | null
  startedAt: Date
  endedAt: Date | null
  note: string
  calories: Calories | null
}

/** A set that was done. Planned sets live in the routine, not here. */
export type LiftSet = {
  id: string
  workoutId: string
  exerciseId: string
  setNo: number
  reps: number
  weightKg: number
  /** Seconds held, for a timed exercise (reps and weight are then 0); left out otherwise. */
  durationSeconds?: number | null
  doneAt: Date
}

export type CardioEntry = {
  id: string
  workoutId: string
  activity: CardioActivity
  durationSeconds: number
  /** Null for activities with no distance, such as HIIT. */
  distanceMeters: number | null
  avgHeartRate: number | null
}

export const liftSetInputSchema = z.object({
  exerciseId: z.string().min(1),
  reps: z.number().int().min(0).max(100),
  weightKg: z.number().min(0).max(500),
  durationSeconds: z.number().int().min(1).max(MAX_HOLD_SECONDS).nullable().optional(),
})
export type LiftSetInput = z.infer<typeof liftSetInputSchema>

export const cardioInputSchema = z.object({
  activity: z.enum(CARDIO_ACTIVITY_KEYS as [CardioActivity, ...CardioActivity[]]),
  durationSeconds: z
    .number()
    .int()
    .min(60)
    .max(24 * 60 * 60),
  distanceMeters: z.number().int().positive().max(500_000).nullable(),
  avgHeartRate: z.number().int().min(30).max(240).nullable(),
  note: z.string().trim().max(NOTE_MAX_LENGTH),
})
export type CardioInput = z.infer<typeof cardioInputSchema>

export const caloriesSchema = z.object({
  kcal: z.number().int().min(0).max(MAX_WORKOUT_KCAL),
  source: z.enum(CALORIE_SOURCES),
})

export const isOpenWorkout = (workout: Workout) => workout.endedAt === null

/** Minutes from start to end, or to `now` while the workout is still going. */
export const workoutMinutes = (workout: Workout, now: Date) =>
  Math.max(
    0,
    Math.round(((workout.endedAt ?? now).getTime() - workout.startedAt.getTime()) / 60_000),
  )

/**
 * When a forgotten workout most likely ended: at its last set, or now with none logged. The person
 * can change it.
 */
export const likelyEnd = (workout: Workout, sets: readonly LiftSet[], now: Date) => {
  const times = sets
    .filter((set) => set.workoutId === workout.id)
    .map((set) => set.doneAt.getTime())
    .filter((time) => time > workout.startedAt.getTime() && time <= now.getTime())
  return times.length > 0 ? new Date(Math.max(...times)) : now
}

/** The heaviest set, and the most reps at that weight: what the design's chart plots. */
export const topSet = (sets: readonly LiftSet[]) =>
  sets.reduce<LiftSet | null>((best, set) => {
    if (!best) return set
    // A timed set's best is the longest hold.
    const held = set.durationSeconds ?? 0
    const bestHeld = best.durationSeconds ?? 0
    if (held !== bestHeld) return held > bestHeld ? set : best
    if (set.weightKg > best.weightKg) return set
    return set.weightKg === best.weightKg && set.reps > best.reps ? set : best
  }, null)

/** "45 s" or "1:30" for a timed set, "62.5 × 8" for weight and reps. */
export const setText = (set: Pick<LiftSet, 'weightKg' | 'reps' | 'durationSeconds'>) =>
  set.durationSeconds
    ? set.durationSeconds < 60
      ? `${set.durationSeconds} s`
      : formatDuration(set.durationSeconds)
    : `${set.weightKg} × ${set.reps}`

/** Seconds per kilometre, or null when the distance is unknown. */
export const paceSecondsPerKm = (entry: Pick<CardioEntry, 'durationSeconds' | 'distanceMeters'>) =>
  entry.distanceMeters ? Math.round(entry.durationSeconds / (entry.distanceMeters / 1000)) : null

/** "6:43" for minutes and seconds, "1:02:05" past an hour. */
export const formatDuration = (totalSeconds: number) => {
  const seconds = Math.max(0, Math.round(totalSeconds))
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = String(seconds % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

/** Monday 00:00 of the week `date` falls in, in local time. */
export const startOfWeek = (date: Date) => {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7))
  return start
}

export const isThisWeek = (date: Date, now: Date) => {
  const start = startOfWeek(now)
  const end = new Date(start)
  end.setDate(end.getDate() + 7)
  return date >= start && date < end
}
