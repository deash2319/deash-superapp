import { CARDIO_ACTIVITIES, type ExerciseCategory } from './fitness.constants'
import { toDayKey } from './fitness-day.entity'
import { isBodyweight, isTimed, type Exercise } from './fitness-exercise.entity'
import { describeSets } from './fitness-progression.entity'
import {
  isOpenWorkout,
  startOfWeek,
  type CardioEntry,
  type LiftSet,
  type Workout,
} from './fitness-workout.entity'

/*
 * Training as hills: one for each exercise of a workout, in the order they were done, with a peak
 * for each set. A peak's height is that set against the person's best for the exercise.
 */

/** What a lift is measured in: weight once any was used, else reps, or seconds for a hold. */
export type HillUnit = 'kg' | 'reps' | 's'

export type LiftHill = {
  kind: 'lift'
  /** Unique on the page. */
  id: string
  exerciseId: string
  name: string
  tone: ExerciseCategory
  /** Each set against the best ever, 0 to 1. */
  peaks: number[]
  /** The best set, in `unit`. */
  top: number
  unit: HillUnit
  /** "50 kg × 8, 8, 7" */
  sets: string
  /** The time before: null the first time ever. */
  before: { day: string; change: number } | null
}

export type CardioHill = {
  kind: 'cardio'
  id: string
  name: string
  minutes: number
}

export type HillSession = {
  workoutId: string
  name: string
  /** YYYY-MM-DD */
  day: string
  kcal: number | null
  hills: (LiftHill | CardioHill)[]
}

export type Training = {
  workouts: readonly Workout[]
  sets: readonly LiftSet[]
  cardio: readonly CardioEntry[]
  exercises: readonly Exercise[]
}

const round = (value: number) => Math.round(value * 100) / 100

/** Every finished workout as hills, oldest first. */
export const hillSessions = ({ workouts, sets, cardio, exercises }: Training): HillSession[] => {
  const exerciseOf = new Map(exercises.map((exercise) => [exercise.id, exercise]))
  const setsOfExercise = Map.groupBy(sets, (set) => set.exerciseId)
  const units = new Map<string, { unit: HillUnit; best: number }>()
  const valueOf = (set: LiftSet, unit: HillUnit) =>
    unit === 'kg' ? set.weightKg : unit === 's' ? (set.durationSeconds ?? 0) : set.reps
  const unitFor = (exercise: Exercise) => {
    const known = units.get(exercise.id)
    if (known) return known
    const all = setsOfExercise.get(exercise.id) ?? []
    const unit: HillUnit = isTimed(exercise)
      ? 's'
      : all.some((set) => set.weightKg > 0)
        ? 'kg'
        : 'reps'
    const found = { unit, best: Math.max(1, ...all.map((set) => valueOf(set, unit))) }
    units.set(exercise.id, found)
    return found
  }
  const setsByWorkout = Map.groupBy(sets, (set) => set.workoutId)
  const cardioByWorkout = Map.groupBy(cardio, (entry) => entry.workoutId)
  const last = new Map<string, { day: string; top: number }>()

  return workouts
    .filter((workout) => !isOpenWorkout(workout))
    .toSorted((a, b) => a.startedAt.getTime() - b.startedAt.getTime())
    .map((workout) => {
      const day = toDayKey(workout.startedAt)
      const ordered = (setsByWorkout.get(workout.id) ?? []).toSorted(
        (a, b) => a.doneAt.getTime() - b.doneAt.getTime() || a.setNo - b.setNo,
      )
      const lifts = [...Map.groupBy(ordered, (set) => set.exerciseId)].flatMap(
        ([exerciseId, done]): LiftHill[] => {
          const exercise = exerciseOf.get(exerciseId)
          if (!exercise) return []
          const { unit, best } = unitFor(exercise)
          const top = Math.max(...done.map((set) => valueOf(set, unit)))
          const before = last.get(exerciseId)
          last.set(exerciseId, { day, top })
          return [
            {
              kind: 'lift',
              id: `${workout.id}/${exerciseId}`,
              exerciseId,
              name: exercise.name,
              tone: exercise.category,
              peaks: done.map((set) => valueOf(set, unit) / best),
              top,
              unit,
              sets: describeSets(done, isBodyweight(exercise)),
              before: before ? { day: before.day, change: round(top - before.top) } : null,
            },
          ]
        },
      )
      const runs = (cardioByWorkout.get(workout.id) ?? []).map((entry): CardioHill => ({
        kind: 'cardio',
        id: entry.id,
        name: CARDIO_ACTIVITIES[entry.activity].label,
        minutes: Math.round(entry.durationSeconds / 60),
      }))
      return {
        workoutId: workout.id,
        name: workout.name,
        day,
        kcal: workout.calories?.kcal ?? null,
        hills: [...lifts, ...runs],
      }
    })
    .filter((session) => session.hills.length > 0)
}

export type HillWeek = { monday: string; sessions: HillSession[] }

/** The sessions of a span split into its weeks, oldest first, weeks with nothing left in. */
export const hillWeeks = (sessions: readonly HillSession[], from: string, to: string) => {
  const inside = sessions.filter(({ day }) => day >= from && day <= to)
  const first = inside[0]
  if (!first) return []
  const weeks: HillWeek[] = []
  const end = new Date(`${to}T12:00`)
  const monday = startOfWeek(new Date(`${first.day}T12:00`))
  while (monday <= end) {
    const key = toDayKey(monday)
    const next = new Date(monday)
    next.setDate(next.getDate() + 7)
    const nextKey = toDayKey(next)
    weeks.push({
      monday: key,
      sessions: inside.filter(({ day }) => day >= key && day < nextKey),
    })
    monday.setDate(monday.getDate() + 7)
  }
  // The weeks still to come, or since training stopped, would only be empty rows at the end.
  while (weeks.at(-1)?.sessions.length === 0) weeks.pop()
  return weeks
}

/** "+2.5 kg", "−1 rep", "same". */
export const changeText = ({ change }: { change: number }, unit: HillUnit) => {
  if (change === 0) return 'same'
  const size = Math.abs(change)
  const word = unit === 'reps' ? (size === 1 ? 'rep' : 'reps') : unit
  return `${change > 0 ? '+' : '−'}${size} ${word}`
}

/** "50 kg", "8 reps", "45 s". */
export const topText = ({ top, unit }: Pick<LiftHill, 'top' | 'unit'>) =>
  `${top} ${unit === 'reps' && top === 1 ? 'rep' : unit}`
