import { z } from 'zod'
import {
  NOTE_MAX_LENGTH,
  ROUTINE_GOAL_KEYS,
  type RoutineAuthor,
  type RoutineGoal,
} from './fitness.constants'
import { startOfWeek, type Workout } from './fitness-workout.entity'

/** One planned exercise on a routine day. Reps are a range: the top of it earns more weight. */
export type RoutineExercise = {
  id: string
  exerciseId: string
  sets: number
  repsLow: number
  repsHigh: number
  /** Starting weight; null when there is no max to work it out from. */
  targetKg: number | null
  restSeconds: number
  note: string
}

export type RoutineDay = { id: string; name: string; exercises: RoutineExercise[] }

/** A person's training plan, days done in order and repeated. One is active at a time. */
export type Routine = {
  id: string
  personId: string
  name: string
  goal: RoutineGoal
  daysPerWeek: number
  /** YYYY-MM-DD; week 1 starts on this day's Monday. */
  startedOn: string
  madeBy: RoutineAuthor
  /** The coach's short explanation of the plan, or the person's own note. */
  summary: string
  isActive: boolean
  days: RoutineDay[]
}

export const routineRequestSchema = z.object({
  goal: z.enum(ROUTINE_GOAL_KEYS as [RoutineGoal, ...RoutineGoal[]]),
  daysPerWeek: z.number().int().min(1).max(7),
  minutesPerSession: z.number().int().min(20).max(180),
  note: z.string().trim().max(NOTE_MAX_LENGTH),
})

/** What the person asks the coach for when building a routine. */
export type RoutineRequest = z.infer<typeof routineRequestSchema>

const parseDay = (day: string) => {
  const [y = 0, m = 1, d = 1] = day.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Week 1 is the week the routine started; the design shows it as "Week 6". */
export const routineWeek = (routine: Pick<Routine, 'startedOn'>, now: Date) => {
  const weeks =
    (startOfWeek(now).getTime() - startOfWeek(parseDay(routine.startedOn)).getTime()) /
    (7 * 24 * 60 * 60 * 1000)
  return Math.max(1, Math.round(weeks) + 1)
}

/**
 * The day to do next: the one after the most recent workout that followed this routine, so a
 * missed day is not skipped. The first day when none has been done yet.
 */
export const nextRoutineDay = (routine: Routine, workouts: readonly Workout[]) => {
  const dayIds = routine.days.map((day) => day.id)
  const last = [...workouts]
    .filter((workout) => workout.routineDayId && dayIds.includes(workout.routineDayId))
    .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())[0]
  if (!last?.routineDayId) return routine.days[0] ?? null
  const index = dayIds.indexOf(last.routineDayId)
  return routine.days[(index + 1) % routine.days.length] ?? null
}

export const findRoutineDay = (routine: Routine | null, dayId: string | null) =>
  routine?.days.find((day) => day.id === dayId) ?? null
