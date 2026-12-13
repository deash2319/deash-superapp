import { z } from 'zod'
import {
  BODY_AREAS,
  DEFAULT_STEP_KG,
  EXERCISE_CATEGORIES,
  type BodyArea,
  type ExerciseCategory,
} from './fitness.constants'

/** A lift. Cardio is logged by activity instead, so it has no exercise. */
export type Exercise = {
  id: string
  name: string
  category: ExerciseCategory
  /** What the exercise puts weight through; injuries are checked against these. */
  loadedAreas: BodyArea[]
  /** Smallest sensible jump in weight, used when suggesting the next weight. */
  stepKg: number
  /** Set for exercises from the built-in library, so the AI coach can name them. */
  libraryKey: string | null
}

export const exerciseDraftSchema = z.object({
  name: z.string().trim().min(1).max(60),
  category: z.enum(EXERCISE_CATEGORIES),
  loadedAreas: z.array(z.enum(BODY_AREAS)).max(BODY_AREAS.length),
  stepKg: z.number().positive().max(20),
})

export type ExerciseDraft = z.infer<typeof exerciseDraftSchema>

type LibraryEntry = Omit<Exercise, 'id' | 'libraryKey' | 'stepKg'> & { stepKg?: number }

/**
 * Common gym lifts with the areas each loads. A household gets these as its first exercises; the
 * AI coach only picks from exercises with a key, so its routines never name a lift we cannot log.
 */
export const EXERCISE_LIBRARY = {
  bench_press: {
    name: 'Bench press',
    category: 'push',
    loadedAreas: ['shoulder', 'elbow', 'wrist'],
  },
  incline_db_press: {
    name: 'Incline dumbbell press',
    category: 'push',
    loadedAreas: ['shoulder', 'elbow', 'wrist'],
    stepKg: 2,
  },
  overhead_press: {
    name: 'Overhead press',
    category: 'push',
    loadedAreas: ['shoulder', 'elbow', 'wrist', 'lower_back'],
  },
  push_up: { name: 'Push-up', category: 'push', loadedAreas: ['shoulder', 'elbow', 'wrist'] },
  dip: { name: 'Dip', category: 'push', loadedAreas: ['shoulder', 'elbow'] },
  lateral_raise: { name: 'Lateral raise', category: 'push', loadedAreas: ['shoulder'], stepKg: 1 },
  triceps_pushdown: { name: 'Triceps pushdown', category: 'push', loadedAreas: ['elbow'] },
  pull_up: { name: 'Pull-up', category: 'pull', loadedAreas: ['shoulder', 'elbow'] },
  lat_pulldown: { name: 'Lat pulldown', category: 'pull', loadedAreas: ['shoulder', 'elbow'] },
  barbell_row: {
    name: 'Barbell row',
    category: 'pull',
    loadedAreas: ['lower_back', 'shoulder', 'elbow'],
  },
  cable_row: { name: 'Seated cable row', category: 'pull', loadedAreas: ['shoulder', 'elbow'] },
  face_pull: { name: 'Face pull', category: 'pull', loadedAreas: ['shoulder'] },
  biceps_curl: {
    name: 'Biceps curl',
    category: 'pull',
    loadedAreas: ['elbow', 'wrist'],
    stepKg: 1,
  },
  squat: {
    name: 'Back squat',
    category: 'legs',
    loadedAreas: ['knee', 'hip', 'lower_back'],
    stepKg: 5,
  },
  goblet_squat: { name: 'Goblet squat', category: 'legs', loadedAreas: ['knee', 'hip'], stepKg: 2 },
  leg_press: { name: 'Leg press', category: 'legs', loadedAreas: ['knee', 'hip'], stepKg: 5 },
  romanian_deadlift: {
    name: 'Romanian deadlift',
    category: 'legs',
    loadedAreas: ['lower_back', 'hip'],
    stepKg: 5,
  },
  deadlift: {
    name: 'Deadlift',
    category: 'legs',
    loadedAreas: ['lower_back', 'hip', 'knee'],
    stepKg: 5,
  },
  lunge: {
    name: 'Walking lunge',
    category: 'legs',
    loadedAreas: ['knee', 'hip', 'ankle'],
    stepKg: 2,
  },
  hip_thrust: { name: 'Hip thrust', category: 'legs', loadedAreas: ['hip'], stepKg: 5 },
  leg_curl: { name: 'Leg curl', category: 'legs', loadedAreas: ['knee'] },
  calf_raise: { name: 'Calf raise', category: 'legs', loadedAreas: ['ankle'], stepKg: 5 },
  plank: { name: 'Plank', category: 'core', loadedAreas: ['lower_back', 'shoulder'] },
  dead_bug: { name: 'Dead bug', category: 'core', loadedAreas: [] },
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
    category: entry.category,
    loadedAreas: [...entry.loadedAreas],
    stepKg: entry.stepKg ?? DEFAULT_STEP_KG,
    libraryKey: key,
  }
}

/** Rounds a weight to the nearest step the exercise can be loaded in. */
export const roundToStep = (weightKg: number, stepKg: number) =>
  Math.round(Math.round(weightKg / stepKg) * stepKg * 100) / 100
