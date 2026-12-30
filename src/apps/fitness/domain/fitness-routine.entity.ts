import { z } from 'zod'
import {
  NOTE_MAX_LENGTH,
  ROUTINE_AUTHORS,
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

const routineExerciseSchema = z
  .object({
    id: z.uuid(),
    exerciseId: z.uuid(),
    sets: z.number().int().min(1).max(10),
    repsLow: z.number().int().min(1).max(50),
    repsHigh: z.number().int().min(1).max(50),
    targetKg: z.number().min(0).max(9999).nullable(),
    restSeconds: z.number().int().min(0).max(600),
    note: z.string().max(NOTE_MAX_LENGTH),
  })
  .refine((exercise) => exercise.repsHigh >= exercise.repsLow, { path: ['repsHigh'] })

const routineDaySchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(40),
  exercises: z.array(routineExerciseSchema).max(20),
})

/**
 * A whole routine as the server receives it back from the screen, such as a coach preview the
 * person chose to use. Limits match the database's checks.
 */
export const routineSchema = z.object({
  id: z.uuid(),
  personId: z.string().min(1),
  name: z.string().trim().min(1).max(60),
  goal: z.enum(ROUTINE_GOAL_KEYS as [RoutineGoal, ...RoutineGoal[]]),
  daysPerWeek: z.number().int().min(1).max(7),
  startedOn: z.iso.date(),
  madeBy: z.enum(ROUTINE_AUTHORS),
  summary: z.string().max(600),
  isActive: z.boolean(),
  days: z.array(routineDaySchema).max(7),
}) satisfies z.ZodType<Routine>

export const routineRequestSchema = z.object({
  goal: z.enum(ROUTINE_GOAL_KEYS as [RoutineGoal, ...RoutineGoal[]]),
  daysPerWeek: z.number().int().min(1).max(7),
  minutesPerSession: z.number().int().min(20).max(180),
  note: z.string().trim().max(NOTE_MAX_LENGTH),
  /** False keeps the check-in from the coach; sent when left out. */
  sendFeelings: z.boolean().optional(),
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

/** Trained on one day and never planned for more: a one-off from the coach, not a weekly plan. */
const isOneOff = ({ days, daysPerWeek }: Routine) => days.length === 1 && daysPerWeek === 1

/**
 * The routine to follow on a day (YYYY-MM-DD), and one that waits to start. The newest choice is
 * the active one; when it starts later, the plan it replaces carries on until then. Replaced
 * plans and one-offs are both kept inactive, so one-offs are told apart by their single day.
 */
export const routinesOn = (
  routines: readonly Routine[],
  today: string,
): { current: Routine | null; upcoming: Routine | null } => {
  const active = routines.find((routine) => routine.isActive) ?? null
  if (!active || active.startedOn <= today) return { current: active, upcoming: null }
  const replaced = routines
    .filter((one) => !one.isActive && one.startedOn <= today && !isOneOff(one))
    .toSorted((a, b) => b.startedOn.localeCompare(a.startedOn))[0]
  return replaced ? { current: replaced, upcoming: active } : { current: active, upcoming: null }
}

export const findRoutineDay = (routine: Routine | null, dayId: string | null) =>
  routine?.days.find((day) => day.id === dayId) ?? null
