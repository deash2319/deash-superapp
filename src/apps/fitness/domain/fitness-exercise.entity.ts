import { z } from 'zod'
import {
  BODY_AREAS,
  CATEGORY_OF_MUSCLE_GROUP,
  DEFAULT_STEP_KG,
  EQUIPMENT,
  EQUIPMENT_LABELS,
  EXERCISE_MEASURES,
  MUSCLE_GROUP_LABELS,
  MUSCLE_GROUPS,
  type BodyArea,
  type Equipment,
  type ExerciseCategory,
  type ExerciseMeasure,
  type MuscleGroup,
} from './fitness.constants'

/** A lift. Cardio is logged by activity instead, so it has no exercise. */
export type Exercise = {
  id: string
  name: string
  category: ExerciseCategory
  /** The muscles it mainly works. */
  muscleGroup: MuscleGroup
  /** What it is done with; the same name with other equipment is another exercise. */
  equipment: Equipment
  /** What the exercise puts weight through; injuries are checked against these. */
  loadedAreas: BodyArea[]
  /** Smallest sensible jump in weight, used when suggesting the next weight. */
  stepKg: number
  /** Set for exercises from the built-in library, so the AI coach can name them. */
  libraryKey: string | null
  /** `time` for a hold such as a plank, logged in seconds; weight and reps when left out. */
  measure?: ExerciseMeasure
}

/** True for an exercise logged as time held, not weight and reps. */
export const isTimed = (exercise: Pick<Exercise, 'name'> & { measure?: ExerciseMeasure }) =>
  exercise.measure === 'time'

/** True when the body is the load, so the weight of a set is what was added to it. */
export const isBodyweight = (exercise: Pick<Exercise, 'equipment'>) =>
  exercise.equipment === 'bodyweight'

/** A new exercise: its push, pull, legs or core type follows from the muscle group. */
export const exerciseDraftSchema = z.object({
  name: z.string().trim().min(1).max(60),
  muscleGroup: z.enum(MUSCLE_GROUPS),
  equipment: z.enum(EQUIPMENT),
  loadedAreas: z.array(z.enum(BODY_AREAS)).max(BODY_AREAS.length),
  stepKg: z.number().positive().max(20),
  measure: z.enum(EXERCISE_MEASURES).optional(),
})

export type ExerciseDraft = z.infer<typeof exerciseDraftSchema>

type LibraryEntry = Omit<Exercise, 'id' | 'libraryKey' | 'stepKg' | 'category'> & {
  stepKg?: number
}

/**
 * Common gym lifts with the areas each loads. A household gets these as its first exercises; the
 * AI coach only picks from exercises with a key, so its routines never name a lift we cannot log.
 */
export const EXERCISE_LIBRARY = {
  bench_press: {
    name: 'Bench press',
    muscleGroup: 'chest',
    equipment: 'barbell',
    loadedAreas: ['shoulder', 'elbow', 'wrist'],
  },
  incline_db_press: {
    name: 'Incline dumbbell press',
    muscleGroup: 'chest',
    equipment: 'dumbbell',
    loadedAreas: ['shoulder', 'elbow', 'wrist'],
    stepKg: 2,
  },
  overhead_press: {
    name: 'Overhead press',
    muscleGroup: 'shoulders',
    equipment: 'barbell',
    loadedAreas: ['shoulder', 'elbow', 'wrist', 'lower_back'],
  },
  push_up: {
    name: 'Push-up',
    muscleGroup: 'chest',
    equipment: 'bodyweight',
    loadedAreas: ['shoulder', 'elbow', 'wrist'],
  },
  dip: {
    name: 'Dip',
    muscleGroup: 'triceps',
    equipment: 'bodyweight',
    loadedAreas: ['shoulder', 'elbow'],
  },
  lateral_raise: {
    name: 'Lateral raise',
    muscleGroup: 'shoulders',
    equipment: 'dumbbell',
    loadedAreas: ['shoulder'],
    stepKg: 1,
  },
  triceps_pushdown: {
    name: 'Triceps pushdown',
    muscleGroup: 'triceps',
    equipment: 'cable',
    loadedAreas: ['elbow'],
  },
  pull_up: {
    name: 'Pull-up',
    muscleGroup: 'back',
    equipment: 'bodyweight',
    loadedAreas: ['shoulder', 'elbow'],
  },
  lat_pulldown: {
    name: 'Lat pulldown',
    muscleGroup: 'back',
    equipment: 'cable',
    loadedAreas: ['shoulder', 'elbow'],
  },
  barbell_row: {
    name: 'Barbell row',
    muscleGroup: 'back',
    equipment: 'barbell',
    loadedAreas: ['lower_back', 'shoulder', 'elbow'],
  },
  cable_row: {
    name: 'Seated cable row',
    muscleGroup: 'back',
    equipment: 'cable',
    loadedAreas: ['shoulder', 'elbow'],
  },
  face_pull: {
    name: 'Face pull',
    muscleGroup: 'shoulders',
    equipment: 'cable',
    loadedAreas: ['shoulder'],
  },
  biceps_curl: {
    name: 'Biceps curl',
    muscleGroup: 'biceps',
    equipment: 'dumbbell',
    loadedAreas: ['elbow', 'wrist'],
    stepKg: 1,
  },
  squat: {
    name: 'Back squat',
    muscleGroup: 'legs',
    equipment: 'barbell',
    loadedAreas: ['knee', 'hip', 'lower_back'],
    stepKg: 5,
  },
  goblet_squat: {
    name: 'Goblet squat',
    muscleGroup: 'legs',
    equipment: 'kettlebell',
    loadedAreas: ['knee', 'hip'],
    stepKg: 2,
  },
  leg_press: {
    name: 'Leg press',
    muscleGroup: 'legs',
    equipment: 'machine',
    loadedAreas: ['knee', 'hip'],
    stepKg: 5,
  },
  romanian_deadlift: {
    name: 'Romanian deadlift',
    muscleGroup: 'legs',
    equipment: 'barbell',
    loadedAreas: ['lower_back', 'hip'],
    stepKg: 5,
  },
  deadlift: {
    name: 'Deadlift',
    muscleGroup: 'full_body',
    equipment: 'barbell',
    loadedAreas: ['lower_back', 'hip', 'knee'],
    stepKg: 5,
  },
  lunge: {
    name: 'Walking lunge',
    muscleGroup: 'legs',
    equipment: 'dumbbell',
    loadedAreas: ['knee', 'hip', 'ankle'],
    stepKg: 2,
  },
  hip_thrust: {
    name: 'Hip thrust',
    muscleGroup: 'glutes',
    equipment: 'barbell',
    loadedAreas: ['hip'],
    stepKg: 5,
  },
  leg_curl: { name: 'Leg curl', muscleGroup: 'legs', equipment: 'machine', loadedAreas: ['knee'] },
  calf_raise: {
    name: 'Calf raise',
    muscleGroup: 'legs',
    equipment: 'machine',
    loadedAreas: ['ankle'],
    stepKg: 5,
  },
  plank: {
    name: 'Plank',
    muscleGroup: 'core',
    equipment: 'bodyweight',
    loadedAreas: ['lower_back', 'shoulder'],
    measure: 'time',
  },
  side_plank: {
    name: 'Side plank',
    muscleGroup: 'core',
    equipment: 'bodyweight',
    loadedAreas: ['shoulder', 'hip'],
    measure: 'time',
  },
  wall_sit: {
    name: 'Wall sit',
    muscleGroup: 'legs',
    equipment: 'bodyweight',
    loadedAreas: ['knee'],
    measure: 'time',
  },
  dead_hang: {
    name: 'Dead hang',
    muscleGroup: 'back',
    equipment: 'bodyweight',
    loadedAreas: ['shoulder', 'wrist'],
    measure: 'time',
  },
  dead_bug: { name: 'Dead bug', muscleGroup: 'core', equipment: 'bodyweight', loadedAreas: [] },
} as const satisfies Record<string, LibraryEntry>

export type LibraryKey = keyof typeof EXERCISE_LIBRARY
export const LIBRARY_KEYS = Object.keys(EXERCISE_LIBRARY) as LibraryKey[]

export const isLibraryKey = (key: string): key is LibraryKey => Object.hasOwn(EXERCISE_LIBRARY, key)

/** Builds the household's copy of a library exercise. */
export const exerciseFromLibrary = (key: LibraryKey, id: string): Exercise => {
  const entry: LibraryEntry = EXERCISE_LIBRARY[key]
  return {
    id,
    name: entry.name,
    category: CATEGORY_OF_MUSCLE_GROUP[entry.muscleGroup],
    muscleGroup: entry.muscleGroup,
    equipment: entry.equipment,
    loadedAreas: [...entry.loadedAreas],
    stepKg: entry.stepKg ?? DEFAULT_STEP_KG,
    libraryKey: key,
    ...(entry.measure === 'time' ? { measure: 'time' as const } : {}),
  }
}

/** Rounds a weight to the nearest step the exercise can be loaded in. */
export const roundToStep = (weightKg: number, stepKg: number) =>
  Math.round(Math.round(weightKg / stepKg) * stepKg * 100) / 100

/** "Chest · Barbell", under an exercise's name in lists. */
export const exerciseLabel = ({
  muscleGroup,
  equipment,
}: Pick<Exercise, 'muscleGroup' | 'equipment'>) =>
  `${MUSCLE_GROUP_LABELS[muscleGroup]} · ${EQUIPMENT_LABELS[equipment]}`

/** Two exercises are the same when they share a name and equipment (any case). */
export const isSameExercise = (
  a: Pick<Exercise, 'name' | 'equipment'>,
  b: Pick<Exercise, 'name' | 'equipment'>,
) => a.name.trim().toLowerCase() === b.name.trim().toLowerCase() && a.equipment === b.equipment

/**
 * How many workouts each exercise was done in, from the logged sets: the times it was done, not
 * the sets, so five sets in one session count once.
 */
export const timesDone = (
  sets: readonly { exerciseId: string; workoutId: string }[],
): ReadonlyMap<string, number> => {
  const workouts = new Map<string, Set<string>>()
  for (const set of sets) {
    const seen = workouts.get(set.exerciseId) ?? new Set<string>()
    seen.add(set.workoutId)
    workouts.set(set.exerciseId, seen)
  }
  return new Map([...workouts].map(([exerciseId, seen]) => [exerciseId, seen.size]))
}

/** Sorts the exercises done most often first, then by name, so the usual picks are on top. */
export const byMostDone =
  (counts: ReadonlyMap<string, number>) =>
  (a: Pick<Exercise, 'id' | 'name'>, b: Pick<Exercise, 'id' | 'name'>) =>
    (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) || a.name.localeCompare(b.name)
