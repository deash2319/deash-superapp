import { z } from 'zod'
import {
  CARDIO_ACTIVITY_KEYS,
  CARDIO_INTENSITIES,
  MUSCLE_GROUPS,
  NOTE_MAX_LENGTH,
  SET_EFFORTS,
  TODAY_FOCUS_KEYS,
  type CardioActivity,
  type TodayFocus,
} from './fitness.constants'
import {
  bodyAskSchema,
  coachInjuries,
  liftsFor,
  routineAskSchema,
  type BodyAsk,
  type WorkingMaxes,
} from './fitness-coach.entity'
import type { Exercise } from './fitness-exercise.entity'
import type { Injury } from './fitness-injury.entity'
import {
  isOpenWorkout,
  setsOf,
  topSet,
  workoutMinutes,
  type CardioEntry,
  type LiftSet,
  type Workout,
} from './fitness-workout.entity'

/*
 * "Ask the coach for today": one workout, planned around what was trained lately. As with a
 * routine, the coach suggests and the app's own rules pick the weights and leave lifts out.
 */

const RECENT_DAYS = 14
const DAY_MS = 24 * 60 * 60 * 1000

export const todayRequestSchema = z.object({
  focus: z.enum(TODAY_FOCUS_KEYS as [TodayFocus, ...TodayFocus[]]),
  minutes: z.number().int().min(20).max(180),
  note: z.string().trim().max(NOTE_MAX_LENGTH),
  /** False keeps the check-in from the coach; sent when left out. */
  sendFeelings: z.boolean().optional(),
})
/** What the person asks for when they want a workout for today. */
export type TodayRequest = z.infer<typeof todayRequestSchema>

const recentWorkoutSchema = z.object({
  daysAgo: z.number().int().min(0),
  minutes: z.number().int().min(0),
  lifts: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(60),
        muscleGroup: z.enum(MUSCLE_GROUPS),
        sets: z.number().int().min(1),
        /** The heaviest set, and how hard it was; added weight for a bodyweight lift. */
        topKg: z.number().min(0),
        topReps: z.number().int().min(0),
        heldSeconds: z.number().int().min(1).nullable(),
        effort: z.enum(SET_EFFORTS).nullable(),
      }),
    )
    .max(40),
  cardio: z
    .array(
      z.object({
        activity: z.enum(CARDIO_ACTIVITY_KEYS as [CardioActivity, ...CardioActivity[]]),
        minutes: z.number().int().min(0),
        intensity: z.enum(CARDIO_INTENSITIES).nullable(),
      }),
    )
    .max(10),
})
export type RecentWorkout = z.infer<typeof recentWorkoutSchema>

export const todayAskSchema = z.object({
  request: todayRequestSchema.omit({ sendFeelings: true }),
  lifts: routineAskSchema.shape.lifts,
  injuries: routineAskSchema.shape.injuries,
  /** Newest first. */
  recent: z.array(recentWorkoutSchema).max(40),
  body: bodyAskSchema,
})
export type TodayAsk = z.infer<typeof todayAskSchema>

const dayNumber = (date: Date) =>
  Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS)

/** The finished workouts of the last two weeks, newest first, without their names or notes. */
export const recentTraining = ({
  workouts,
  sets,
  cardio,
  exercises,
  now,
}: {
  workouts: readonly Workout[]
  sets: readonly LiftSet[]
  cardio: readonly CardioEntry[]
  exercises: readonly Exercise[]
  now: Date
}): RecentWorkout[] =>
  workouts
    .filter((workout) => !isOpenWorkout(workout))
    .map((workout) => ({ workout, daysAgo: dayNumber(now) - dayNumber(workout.startedAt) }))
    .filter(({ daysAgo }) => daysAgo >= 0 && daysAgo <= RECENT_DAYS)
    .toSorted((a, b) => b.workout.startedAt.getTime() - a.workout.startedAt.getTime())
    .slice(0, 40)
    .map(({ workout, daysAgo }) => {
      const mine = setsOf(sets, [workout])
      return {
        daysAgo,
        minutes: workoutMinutes(workout, now),
        lifts: exercises.flatMap((exercise) => {
          const done = mine.filter((set) => set.exerciseId === exercise.id)
          const top = topSet(done)
          return top
            ? [
                {
                  name: exercise.name,
                  muscleGroup: exercise.muscleGroup,
                  sets: done.length,
                  topKg: top.weightKg,
                  topReps: top.reps,
                  heldSeconds: top.durationSeconds ?? null,
                  effort: top.effort ?? null,
                },
              ]
            : []
        }),
        cardio: cardio
          .filter((entry) => entry.workoutId === workout.id)
          .map((entry) => ({
            activity: entry.activity,
            minutes: Math.round(entry.durationSeconds / 60),
            intensity: entry.intensity ?? null,
          })),
      }
    })

/** The ask for today: what is wanted, the lifts to choose from, injuries and recent training. */
export const todayAsk = ({
  request,
  lifts,
  maxes,
  injuries,
  knownIds,
  recent,
  body,
}: {
  request: TodayAsk['request']
  lifts: readonly Exercise[]
  maxes: WorkingMaxes
  injuries: readonly Injury[]
  knownIds: ReadonlySet<string>
  recent: RecentWorkout[]
  body: BodyAsk
}): TodayAsk => ({
  request,
  lifts: liftsFor(lifts, maxes, knownIds),
  injuries: coachInjuries(injuries),
  recent,
  body,
})
