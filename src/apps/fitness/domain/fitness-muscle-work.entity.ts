import { daysBetween } from './fitness-body-entry.entity'
import type { Muscle } from './fitness.constants'
import { toDayKey } from './fitness-day.entity'
import type { Exercise } from './fitness-exercise.entity'
import { musclesOf } from './fitness-muscle.entity'
import type { LiftSet, Workout } from './fitness-workout.entity'

/**
 * How a muscle would usually feel from its training: a guess, never a target. Soreness peaks one
 * to three days after a session, and more so after something new, heavier or long.
 */
export type SorenessGuess = 'likely' | 'maybe' | 'normal'

export type MuscleSession = {
  exerciseId: string
  name: string
  /** YYYY-MM-DD */
  day: string
  sets: number
  /** False when the muscle only helped. */
  isMain: boolean
  /** Heavier than the time before. */
  wentUp: boolean
  isNew: boolean
}

export type MuscleWork = {
  guess: SorenessGuess
  /** Sets of lifts that mainly work it. */
  sets: number
  wentUp: boolean
  /** Oldest first. */
  sessions: MuscleSession[]
}

const WINDOW_DAYS = 7
const SORE_DAYS = 3
const MANY_SETS = 6

type Training = {
  workouts: readonly Workout[]
  sets: readonly LiftSet[]
  exercises: readonly Exercise[]
}

/** What each lift was done with, session by session, oldest first. */
const liftSessions = ({ workouts, sets, exercises }: Training, until: string) => {
  const ordered = workouts
    .map((workout) => ({ id: workout.id, startedAt: workout.startedAt }))
    .filter((workout) => toDayKey(workout.startedAt) <= until)
    .toSorted((a, b) => a.startedAt.getTime() - b.startedAt.getTime())
  const setsByWorkout = Map.groupBy(sets, (set) => set.workoutId)
  const best = new Map<string, number>()
  return ordered.flatMap(({ id, startedAt }) =>
    [...Map.groupBy(setsByWorkout.get(id) ?? [], (set) => set.exerciseId)].flatMap(
      ([exerciseId, done]) => {
        const exercise = exercises.find((one) => one.id === exerciseId)
        if (!exercise) return []
        const topKg = Math.max(...done.map((set) => set.weightKg))
        const before = best.get(exerciseId)
        best.set(exerciseId, topKg)
        return [
          {
            exercise,
            day: toDayKey(startedAt),
            sets: done.length,
            wentUp: before !== undefined && topKg > before,
            isNew: before === undefined,
          },
        ]
      },
    ),
  )
}

const guessFor = (sessions: readonly MuscleSession[], day: string): SorenessGuess => {
  const recent = sessions.filter((session) => {
    const ago = daysBetween(session.day, day)
    return ago > 0 && ago <= SORE_DAYS
  })
  const main = recent.filter((session) => session.isMain)
  const mainSets = main.reduce((sum, session) => sum + session.sets, 0)
  if (main.some((session) => session.wentUp || session.isNew) || mainSets >= MANY_SETS) {
    return 'likely'
  }
  return recent.length > 0 ? 'maybe' : 'normal'
}

/** What every muscle did in the seven days up to `day`; muscles not trained are left out. */
export const muscleWork = (training: Training, day: string): ReadonlyMap<Muscle, MuscleWork> => {
  const byMuscle = new Map<Muscle, MuscleSession[]>()
  for (const { exercise, ...session } of liftSessions(training, day)) {
    if (daysBetween(session.day, day) >= WINDOW_DAYS) continue
    const { main, helps } = musclesOf(exercise)
    const add = (muscle: Muscle, isMain: boolean) =>
      byMuscle.set(muscle, [
        ...(byMuscle.get(muscle) ?? []),
        { ...session, exerciseId: exercise.id, name: exercise.name, isMain },
      ])
    for (const muscle of main) add(muscle, true)
    for (const muscle of helps) add(muscle, false)
  }
  return new Map(
    [...byMuscle].map(([muscle, sessions]) => {
      const main = sessions.filter((session) => session.isMain)
      return [
        muscle,
        {
          guess: guessFor(sessions, day),
          sets: main.reduce((sum, session) => sum + session.sets, 0),
          wentUp: main.some((session) => session.wentUp),
          sessions,
        },
      ]
    }),
  )
}
