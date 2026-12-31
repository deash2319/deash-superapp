import { z } from 'zod'
import {
  BODY_AREAS,
  CALORIE_SOURCES,
  CARDIO_ACTIVITY_KEYS,
  CARDIO_INTENSITIES,
  DANCE_STYLE_KEYS,
  EQUIPMENT,
  EXERCISE_CATEGORIES,
  EXERCISE_MEASURES,
  MUSCLE_GROUPS,
  INJURY_AREAS,
  INJURY_LEVELS,
  INJURY_SIDES,
  ROUTINE_AUTHORS,
  ROUTINE_GOAL_KEYS,
  WORKOUT_KINDS,
  SET_EFFORTS,
  type CardioActivity,
  type DanceStyle,
  type RoutineGoal,
} from '../domain/fitness.constants'
import type { BodyWeight } from '../domain/fitness-body-weight.entity'
import type { Exercise } from '../domain/fitness-exercise.entity'
import type { Injury } from '../domain/fitness-injury.entity'
import type { RepMax } from '../domain/fitness-rep-max.entity'
import type { Routine, RoutineDay, RoutineExercise } from '../domain/fitness-routine.entity'
import type { CardioEntry, LiftSet, Workout } from '../domain/fitness-workout.entity'

// A mapper translates between two shapes of the same thing: the database row (snake_case, as
// Postgres stores it) and the domain object (camelCase, as the use cases and screens use it).
// Rows are checked with zod on the way in, so a surprise in the database fails loudly here
// instead of showing up later as a broken screen.

/** Every row written carries the household it belongs to; RLS checks it on the way in. */
type Owned = { household_id: string }

const id = z.string()
// Postgres `numeric` can come back as a string, so it is turned into a number either way.
const num = z.coerce.number()
const nullableNum = z.coerce.number().nullable()
/** `timestamptz` arrives as an ISO string; the domain works with Date. */
const moment = z.string().transform((value) => new Date(value))
/** `date` arrives as YYYY-MM-DD, which is what the domain keeps too. */
const day = z.string()

// ----- exercises -----

export const exerciseRowSchema = z.object({
  id,
  name: z.string(),
  category: z.enum(EXERCISE_CATEGORIES),
  // Defaults keep rows read before these columns existed parsing.
  muscle_group: z.enum(MUSCLE_GROUPS).nullable().default(null),
  equipment: z.enum(EQUIPMENT).default('other'),
  loaded_areas: z.array(z.enum(BODY_AREAS)),
  step_kg: num,
  library_key: z.string().nullable(),
  measure: z.enum(EXERCISE_MEASURES).default('reps'),
})
export type ExerciseRow = z.infer<typeof exerciseRowSchema>

/** For a row with no muscle group yet: the group its type most likely means. */
const MUSCLE_GROUP_OF_CATEGORY = {
  push: 'chest',
  pull: 'back',
  legs: 'legs',
  core: 'core',
} as const satisfies Record<(typeof EXERCISE_CATEGORIES)[number], (typeof MUSCLE_GROUPS)[number]>

export const toExercise = (input: unknown): Exercise => {
  const row = exerciseRowSchema.parse(input)
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    muscleGroup: row.muscle_group ?? MUSCLE_GROUP_OF_CATEGORY[row.category],
    equipment: row.equipment,
    loadedAreas: row.loaded_areas,
    stepKg: row.step_kg,
    libraryKey: row.library_key,
    ...(row.measure === 'time' ? { measure: 'time' as const } : {}),
  }
}

export const fromExercise = (exercise: Exercise, householdId: string): ExerciseRow & Owned => ({
  id: exercise.id,
  household_id: householdId,
  name: exercise.name,
  category: exercise.category,
  muscle_group: exercise.muscleGroup,
  equipment: exercise.equipment,
  loaded_areas: exercise.loadedAreas,
  step_kg: exercise.stepKg,
  library_key: exercise.libraryKey,
  measure: exercise.measure ?? 'reps',
})

// ----- workouts -----

export const workoutRowSchema = z.object({
  id,
  person_id: id,
  kind: z.enum(WORKOUT_KINDS),
  name: z.string(),
  routine_day_id: id.nullable(),
  started_at: moment,
  ended_at: moment.nullable(),
  note: z.string(),
  calories_kcal: nullableNum,
  calories_source: z.enum(CALORIE_SOURCES).nullable(),
})
export type WorkoutRow = Omit<z.infer<typeof workoutRowSchema>, 'started_at' | 'ended_at'> & {
  started_at: string
  ended_at: string | null
}

export const toWorkout = (input: unknown): Workout => {
  const row = workoutRowSchema.parse(input)
  return {
    id: row.id,
    personId: row.person_id,
    kind: row.kind,
    name: row.name,
    routineDayId: row.routine_day_id,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    note: row.note,
    // The database keeps calories in two columns that are both set or both empty.
    calories:
      row.calories_kcal !== null && row.calories_source !== null
        ? { kcal: row.calories_kcal, source: row.calories_source }
        : null,
  }
}

export const fromWorkout = (workout: Workout, householdId: string): WorkoutRow & Owned => ({
  id: workout.id,
  household_id: householdId,
  person_id: workout.personId,
  kind: workout.kind,
  name: workout.name,
  routine_day_id: workout.routineDayId,
  started_at: workout.startedAt.toISOString(),
  ended_at: workout.endedAt?.toISOString() ?? null,
  note: workout.note,
  calories_kcal: workout.calories?.kcal ?? null,
  calories_source: workout.calories?.source ?? null,
})

// ----- lift sets -----

export const liftSetRowSchema = z.object({
  id,
  workout_id: id,
  exercise_id: id,
  set_no: num,
  reps: num,
  weight_kg: num,
  duration_seconds: nullableNum.default(null),
  effort: z.enum(SET_EFFORTS).nullable().default(null),
  done_at: moment,
})
export type LiftSetRow = Omit<z.infer<typeof liftSetRowSchema>, 'done_at'> & { done_at: string }

export const toLiftSet = (input: unknown): LiftSet => {
  const row = liftSetRowSchema.parse(input)
  return {
    id: row.id,
    workoutId: row.workout_id,
    exerciseId: row.exercise_id,
    setNo: row.set_no,
    reps: row.reps,
    weightKg: row.weight_kg,
    ...(row.duration_seconds !== null ? { durationSeconds: row.duration_seconds } : {}),
    ...(row.effort && { effort: row.effort }),
    doneAt: row.done_at,
  }
}

export const fromLiftSet = (set: LiftSet, householdId: string): LiftSetRow & Owned => ({
  id: set.id,
  household_id: householdId,
  workout_id: set.workoutId,
  exercise_id: set.exerciseId,
  set_no: set.setNo,
  reps: set.reps,
  weight_kg: set.weightKg,
  duration_seconds: set.durationSeconds ?? null,
  effort: set.effort ?? null,
  done_at: set.doneAt.toISOString(),
})

// ----- cardio entries -----

export const cardioEntryRowSchema = z.object({
  id,
  workout_id: id,
  activity: z.enum(CARDIO_ACTIVITY_KEYS as [CardioActivity, ...CardioActivity[]]),
  duration_seconds: num,
  distance_meters: nullableNum,
  avg_heart_rate: nullableNum,
  intensity: z.enum(CARDIO_INTENSITIES).nullable(),
  dance_style: z.enum(DANCE_STYLE_KEYS as [DanceStyle, ...DanceStyle[]]).nullable(),
  active_percent: nullableNum,
})
export type CardioEntryRow = z.infer<typeof cardioEntryRowSchema>

export const toCardioEntry = (input: unknown): CardioEntry => {
  const row = cardioEntryRowSchema.parse(input)
  return {
    id: row.id,
    workoutId: row.workout_id,
    activity: row.activity,
    durationSeconds: row.duration_seconds,
    distanceMeters: row.distance_meters,
    avgHeartRate: row.avg_heart_rate,
    ...(row.intensity && { intensity: row.intensity }),
    ...(row.dance_style && { danceStyle: row.dance_style }),
    ...(row.active_percent && { activePercent: row.active_percent }),
  }
}

export const fromCardioEntry = (
  entry: CardioEntry,
  householdId: string,
): CardioEntryRow & Owned => ({
  id: entry.id,
  household_id: householdId,
  workout_id: entry.workoutId,
  activity: entry.activity,
  duration_seconds: entry.durationSeconds,
  distance_meters: entry.distanceMeters,
  avg_heart_rate: entry.avgHeartRate,
  intensity: entry.intensity ?? null,
  dance_style: entry.danceStyle ?? null,
  active_percent: entry.activePercent ?? null,
})

// ----- rep maxes -----

export const repMaxRowSchema = z.object({
  id,
  person_id: id,
  exercise_id: id,
  reps: num,
  weight_kg: num,
  tested_on: day,
})
export type RepMaxRow = z.infer<typeof repMaxRowSchema>

export const toRepMax = (input: unknown): RepMax => {
  const row = repMaxRowSchema.parse(input)
  return {
    id: row.id,
    personId: row.person_id,
    exerciseId: row.exercise_id,
    reps: row.reps,
    weightKg: row.weight_kg,
    testedOn: row.tested_on,
  }
}

export const fromRepMax = (max: RepMax, householdId: string): RepMaxRow & Owned => ({
  id: max.id,
  household_id: householdId,
  person_id: max.personId,
  exercise_id: max.exerciseId,
  reps: max.reps,
  weight_kg: max.weightKg,
  tested_on: max.testedOn,
})

// ----- injuries -----

export const injuryRowSchema = z.object({
  id,
  person_id: id,
  area: z.enum(INJURY_AREAS),
  side: z.enum(INJURY_SIDES),
  level: z.enum(INJURY_LEVELS),
  note: z.string(),
  started_on: day,
  healed_on: day.nullable(),
})
export type InjuryRow = z.infer<typeof injuryRowSchema>

export const toInjury = (input: unknown): Injury => {
  const row = injuryRowSchema.parse(input)
  return {
    id: row.id,
    personId: row.person_id,
    area: row.area,
    side: row.side,
    level: row.level,
    note: row.note,
    startedOn: row.started_on,
    healedOn: row.healed_on,
  }
}

export const fromInjury = (injury: Injury, householdId: string): InjuryRow & Owned => ({
  id: injury.id,
  household_id: householdId,
  person_id: injury.personId,
  area: injury.area,
  side: injury.side,
  level: injury.level,
  note: injury.note,
  started_on: injury.startedOn,
  healed_on: injury.healedOn,
})

// ----- body weights -----

export const bodyWeightRowSchema = z.object({
  id,
  person_id: id,
  measured_on: day,
  weight_kg: num,
})
export type BodyWeightRow = z.infer<typeof bodyWeightRowSchema>

export const toBodyWeight = (input: unknown): BodyWeight => {
  const row = bodyWeightRowSchema.parse(input)
  return {
    id: row.id,
    personId: row.person_id,
    measuredOn: row.measured_on,
    weightKg: row.weight_kg,
  }
}

export const fromBodyWeight = (entry: BodyWeight, householdId: string): BodyWeightRow & Owned => ({
  id: entry.id,
  household_id: householdId,
  person_id: entry.personId,
  measured_on: entry.measuredOn,
  weight_kg: entry.weightKg,
})

// ----- routines: one routine is three tables (routines -> routine_days -> routine_exercises) -----

export const routineRowSchema = z.object({
  id,
  person_id: id,
  name: z.string(),
  goal: z.enum(ROUTINE_GOAL_KEYS as [RoutineGoal, ...RoutineGoal[]]),
  days_per_week: num,
  started_on: day,
  made_by: z.enum(ROUTINE_AUTHORS),
  summary: z.string(),
  is_active: z.boolean(),
})
export type RoutineRow = z.infer<typeof routineRowSchema>

export const routineDayRowSchema = z.object({
  id,
  routine_id: id,
  position: num,
  name: z.string(),
})
export type RoutineDayRow = z.infer<typeof routineDayRowSchema>

export const routineExerciseRowSchema = z.object({
  id,
  routine_day_id: id,
  exercise_id: id,
  position: num,
  sets: num,
  reps_low: num,
  reps_high: num,
  target_kg: nullableNum,
  rest_seconds: num,
  note: z.string(),
})
export type RoutineExerciseRow = z.infer<typeof routineExerciseRowSchema>

const byPosition = <T extends { position: number }>(a: T, b: T) => a.position - b.position

const toRoutineExercise = (row: RoutineExerciseRow): RoutineExercise => ({
  id: row.id,
  exerciseId: row.exercise_id,
  sets: row.sets,
  repsLow: row.reps_low,
  repsHigh: row.reps_high,
  targetKg: row.target_kg,
  restSeconds: row.rest_seconds,
  note: row.note,
})

/**
 * Puts one routine back together from its rows in the three tables. Days and exercises come in
 * the order they are stored (`position`), and rows that belong to other routines are ignored.
 */
export const toRoutine = (
  input: unknown,
  dayInputs: unknown[],
  exerciseInputs: unknown[],
): Routine => {
  const row = routineRowSchema.parse(input)
  const dayRows = dayInputs
    .map((day) => routineDayRowSchema.parse(day))
    .filter((day) => day.routine_id === row.id)
    .sort(byPosition)
  const exerciseRows = exerciseInputs.map((exercise) => routineExerciseRowSchema.parse(exercise))
  const toDay = (day: RoutineDayRow): RoutineDay => {
    const onDay = exerciseRows.filter((exercise) => exercise.routine_day_id === day.id)
    return { id: day.id, name: day.name, exercises: onDay.sort(byPosition).map(toRoutineExercise) }
  }
  return {
    id: row.id,
    personId: row.person_id,
    name: row.name,
    goal: row.goal,
    daysPerWeek: row.days_per_week,
    startedOn: row.started_on,
    madeBy: row.made_by,
    summary: row.summary,
    isActive: row.is_active,
    days: dayRows.map(toDay),
  }
}

type RoutineRows = {
  routine: RoutineRow & Owned
  days: (RoutineDayRow & Owned)[]
  exercises: (RoutineExerciseRow & Owned)[]
}

/** Splits a routine into the rows for its three tables; list order becomes `position`. */
export const fromRoutine = (routine: Routine, householdId: string): RoutineRows => {
  const toDayRow = (day: RoutineDay, position: number): RoutineDayRow & Owned => ({
    id: day.id,
    household_id: householdId,
    routine_id: routine.id,
    position,
    name: day.name,
  })
  const toExerciseRows = (day: RoutineDay) => {
    const toRow = (exercise: RoutineExercise, position: number): RoutineExerciseRow & Owned => ({
      id: exercise.id,
      household_id: householdId,
      routine_day_id: day.id,
      exercise_id: exercise.exerciseId,
      position,
      sets: exercise.sets,
      reps_low: exercise.repsLow,
      reps_high: exercise.repsHigh,
      target_kg: exercise.targetKg,
      rest_seconds: exercise.restSeconds,
      note: exercise.note,
    })
    return day.exercises.map(toRow)
  }
  return {
    routine: {
      id: routine.id,
      household_id: householdId,
      person_id: routine.personId,
      name: routine.name,
      goal: routine.goal,
      days_per_week: routine.daysPerWeek,
      started_on: routine.startedOn,
      made_by: routine.madeBy,
      summary: routine.summary,
      is_active: routine.isActive,
    },
    days: routine.days.map(toDayRow),
    exercises: routine.days.flatMap(toExerciseRows),
  }
}
