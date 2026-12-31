import { z } from 'zod'
import {
  CALORIE_SOURCES,
  CARDIO_ACTIVITIES,
  CARDIO_ACTIVITY_KEYS,
  CARDIO_INTENSITIES,
  CARDIO_INTENSITY_LABELS,
  DANCE_STYLE_KEYS,
  DANCE_STYLES,
  MAX_HOLD_SECONDS,
  MAX_WORKOUT_KCAL,
  MIN_ACTIVE_PERCENT,
  NOTE_MAX_LENGTH,
  SET_EFFORTS,
  shareOf,
  type CalorieSource,
  type CardioActivity,
  type CardioIntensity,
  type DanceStyle,
  type SetEffort,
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
  /** For a bodyweight exercise or a hold: the weight added to the body, usually 0. */
  weightKg: number
  /** Seconds held, for a timed exercise (reps are then 0); left out otherwise. */
  durationSeconds?: number | null
  /** How hard it was, when the person said. */
  effort?: SetEffort | null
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
  /** How hard it was; left out for entries from before 30 Dec 2026. */
  intensity?: CardioIntensity | null
  /** For a dance: what kind of session. */
  danceStyle?: DanceStyle | null
  /** For what stops and starts (`shareOf`): the share of it, 10 to 100, spent dancing or moving. */
  activePercent?: number | null
}

export const liftSetInputSchema = z.object({
  exerciseId: z.string().min(1),
  reps: z.number().int().min(0).max(100),
  weightKg: z.number().min(0).max(500),
  durationSeconds: z.number().int().min(1).max(MAX_HOLD_SECONDS).nullable().optional(),
  effort: z.enum(SET_EFFORTS).nullable().optional(),
})
export type LiftSetInput = z.infer<typeof liftSetInputSchema>

/** A session to log. Each activity takes only what it is measured in. */
export const cardioInputSchema = z
  .object({
    activity: z.enum(CARDIO_ACTIVITY_KEYS as [CardioActivity, ...CardioActivity[]]),
    durationSeconds: z
      .number()
      .int()
      .min(60)
      .max(24 * 60 * 60),
    distanceMeters: z.number().int().positive().max(500_000).nullable(),
    avgHeartRate: z.number().int().min(30).max(240).nullable(),
    intensity: z.enum(CARDIO_INTENSITIES),
    danceStyle: z
      .enum(DANCE_STYLE_KEYS as [DanceStyle, ...DanceStyle[]])
      .nullable()
      .optional(),
    activePercent: z.number().int().min(MIN_ACTIVE_PERCENT).max(100).nullable().optional(),
    note: z.string().trim().max(NOTE_MAX_LENGTH),
    /** When it finished, for a session logged later; now when left out. */
    endedAt: z.date().optional(),
  })
  .refine(
    ({ activity, distanceMeters }) =>
      (CARDIO_ACTIVITIES[activity].distanceUnit !== null) === (distanceMeters !== null),
    { path: ['distanceMeters'] },
  )
  .refine(
    ({ activity, danceStyle, activePercent }) =>
      activity === 'dance'
        ? danceStyle && activePercent
        : !danceStyle && (shareOf(activity) !== null || !activePercent),
    { path: ['activePercent'] },
  )
export type CardioInput = z.infer<typeof cardioInputSchema>

export const caloriesSchema = z.object({
  kcal: z.number().int().min(0).max(MAX_WORKOUT_KCAL),
  source: z.enum(CALORIE_SOURCES),
})

export const isOpenWorkout = (workout: Workout) => workout.endedAt === null

/** The sets of these workouts only: sets carry no person, so lists of them hold both people's. */
export const setsOf = (sets: readonly LiftSet[], workouts: readonly Pick<Workout, 'id'>[]) => {
  const ids = new Set(workouts.map((workout) => workout.id))
  return sets.filter((set) => ids.has(set.workoutId))
}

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

/** The heaviest set, and the most reps (or the longest hold) at that weight. */
export const topSet = (sets: readonly LiftSet[]) =>
  sets.reduce<LiftSet | null>((best, set) => {
    if (!best) return set
    if (set.weightKg !== best.weightKg) return set.weightKg > best.weightKg ? set : best
    const held = set.durationSeconds ?? 0
    const bestHeld = best.durationSeconds ?? 0
    if (held !== bestHeld) return held > bestHeld ? set : best
    return set.reps > best.reps ? set : best
  }, null)

/** "45 s" under a minute, "1:30" from there. */
export const holdText = (seconds: number) =>
  seconds < 60 ? `${seconds} s` : formatDuration(seconds)

export const repsText = (reps: number | string) => `${reps} ${reps === 1 ? 'rep' : 'reps'}`

/**
 * One set in short: "62.5 × 8"; "8 reps" or "+10 kg × 8" for a bodyweight exercise; "45 s" or
 * "+10 kg · 45 s" for a hold.
 */
export const setText = (
  set: Pick<LiftSet, 'weightKg' | 'reps' | 'durationSeconds'>,
  isBodyweight = false,
) => {
  const added = set.weightKg > 0 ? `+${set.weightKg} kg` : ''
  if (set.durationSeconds) {
    return [added, holdText(set.durationSeconds)].filter(Boolean).join(' · ')
  }
  if (!isBodyweight) return `${set.weightKg} × ${set.reps}`
  return added ? `${added} × ${set.reps}` : repsText(set.reps)
}

/** Seconds per kilometre, or null when the distance is unknown. */
export const paceSecondsPerKm = (entry: Pick<CardioEntry, 'durationSeconds' | 'distanceMeters'>) =>
  entry.distanceMeters ? Math.round(entry.durationSeconds / (entry.distanceMeters / 1000)) : null

/** Average speed, or null when the distance is unknown. */
export const kmPerHour = (entry: Pick<CardioEntry, 'durationSeconds' | 'distanceMeters'>) =>
  entry.distanceMeters ? entry.distanceMeters / 1000 / (entry.durationSeconds / 3600) : null

/** "Dance: cypher" for a dance with a type, otherwise the activity, such as "Run". */
export const cardioName = ({
  activity,
  danceStyle,
}: Pick<CardioEntry, 'activity' | 'danceStyle'>) => {
  const { label } = CARDIO_ACTIVITIES[activity]
  return danceStyle && danceStyle !== 'other'
    ? `${label}: ${DANCE_STYLES[danceStyle].label.toLowerCase()}`
    : label
}

/** Distance and pace as the sport says them: "3 km · 6:43 /km", or "1,200 m · 2:30 /100 m". */
const distanceTexts = (entry: CardioEntry) => {
  const pace = paceSecondsPerKm(entry)
  if (!entry.distanceMeters || pace === null) return []
  return CARDIO_ACTIVITIES[entry.activity].distanceUnit === 'm'
    ? [`${entry.distanceMeters.toLocaleString('en-SG')} m`, `${formatDuration(pace / 10)} /100 m`]
    : [`${entry.distanceMeters / 1000} km`, `${formatDuration(pace)} /km`]
}

/** "dancing 60%" or "moving 60%"; nothing for a session that never stopped. */
const shareText = ({ activity, activePercent }: CardioEntry) => {
  const share = shareOf(activity)
  return share && activePercent && activePercent < 100 ? `${share.verb} ${activePercent}%` : null
}

/** "20:10 · 3 km · 6:43 /km · Hard · 158 bpm": a session in one line. */
export const describeCardio = (entry: CardioEntry) =>
  [
    formatDuration(entry.durationSeconds),
    ...distanceTexts(entry),
    entry.intensity ? CARDIO_INTENSITY_LABELS[entry.intensity] : null,
    shareText(entry),
    entry.avgHeartRate ? `${entry.avgHeartRate} bpm` : null,
  ]
    .filter(Boolean)
    .join(' · ')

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
