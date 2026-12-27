/** The kinds of workout. A new kind (mobility, sport) is one entry here plus its own table. */
export const WORKOUT_KINDS = ['lift', 'cardio'] as const
export type WorkoutKind = (typeof WORKOUT_KINDS)[number]

/** Joints and regions an exercise loads and an injury can affect, in head-to-toe order. */
export const BODY_AREAS = [
  'neck',
  'shoulder',
  'upper_back',
  'lower_back',
  'elbow',
  'wrist',
  'hip',
  'knee',
  'ankle',
] as const
export type BodyArea = (typeof BODY_AREAS)[number]

export const BODY_AREA_LABELS: Record<BodyArea, string> = {
  neck: 'Neck',
  shoulder: 'Shoulder',
  upper_back: 'Upper back',
  lower_back: 'Lower back',
  elbow: 'Elbow',
  wrist: 'Wrist',
  hip: 'Hip',
  knee: 'Knee',
  ankle: 'Ankle',
}

export const INJURY_SIDES = ['left', 'right', 'both'] as const
export type InjurySide = (typeof INJURY_SIDES)[number]

/**
 * How an injury limits training: `avoid` keeps exercises that load the area out of a routine,
 * `careful` keeps them but lighter.
 */
export const INJURY_LEVELS = ['avoid', 'careful'] as const
export type InjuryLevel = (typeof INJURY_LEVELS)[number]

/** Heaviest share of a one-rep max a routine may set for an exercise that loads a `careful` area. */
export const CAREFUL_MAX_PERCENT = 70

export const EXERCISE_CATEGORIES = ['push', 'pull', 'legs', 'core'] as const
export type ExerciseCategory = (typeof EXERCISE_CATEGORIES)[number]

/** The muscles an exercise mainly works, shown and filtered on in the exercise list. */
export const MUSCLE_GROUPS = [
  'chest',
  'back',
  'shoulders',
  'biceps',
  'triceps',
  'legs',
  'glutes',
  'core',
  'full_body',
] as const
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number]

export const MUSCLE_GROUP_LABELS: Record<MuscleGroup, string> = {
  chest: 'Chest',
  back: 'Back',
  shoulders: 'Shoulders',
  biceps: 'Biceps',
  triceps: 'Triceps',
  legs: 'Legs',
  glutes: 'Glutes',
  core: 'Core',
  full_body: 'Full body',
}

/**
 * The push, pull, legs or core day a muscle group belongs to, which routines are built from, so
 * picking a muscle group is all a new exercise needs.
 */
export const CATEGORY_OF_MUSCLE_GROUP: Record<MuscleGroup, ExerciseCategory> = {
  chest: 'push',
  shoulders: 'push',
  triceps: 'push',
  back: 'pull',
  biceps: 'pull',
  legs: 'legs',
  glutes: 'legs',
  full_body: 'legs',
  core: 'core',
}

/** What an exercise is done with. The same lift with other equipment is its own exercise. */
export const EQUIPMENT = [
  'barbell',
  'dumbbell',
  'machine',
  'cable',
  'bodyweight',
  'kettlebell',
  'other',
] as const
export type Equipment = (typeof EQUIPMENT)[number]

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  barbell: 'Barbell',
  dumbbell: 'Dumbbell',
  machine: 'Machine',
  cable: 'Cable',
  bodyweight: 'Bodyweight',
  kettlebell: 'Kettlebell',
  other: 'Other',
}

/**
 * Cardio activities with their MET value (energy use as a multiple of rest) from the Compendium
 * of Physical Activities. Running uses its speed instead, so its value is only the fallback.
 */
export const CARDIO_ACTIVITIES = {
  run: { label: 'Run', met: 9.8 },
  walk: { label: 'Walk', met: 3.5 },
  cycle: { label: 'Cycle', met: 7.5 },
  row: { label: 'Row', met: 7 },
  swim: { label: 'Swim', met: 7 },
  elliptical: { label: 'Elliptical', met: 5 },
  hiit: { label: 'HIIT', met: 8 },
  other: { label: 'Other', met: 6 },
} as const
export type CardioActivity = keyof typeof CARDIO_ACTIVITIES
export const CARDIO_ACTIVITY_KEYS = Object.keys(CARDIO_ACTIVITIES) as CardioActivity[]

/** MET for resistance training across a whole session, rests included (Compendium 02054). */
export const LIFTING_MET = 5

/** Where a calorie figure came from. Every figure stays editable. */
export const CALORIE_SOURCES = ['manual', 'formula', 'ai'] as const
export type CalorieSource = (typeof CALORIE_SOURCES)[number]

export const ROUTINE_GOALS = {
  strength: 'Get stronger',
  muscle: 'Build muscle',
  general: 'General fitness',
} as const
export type RoutineGoal = keyof typeof ROUTINE_GOALS
export const ROUTINE_GOAL_KEYS = Object.keys(ROUTINE_GOALS) as RoutineGoal[]

/** Who wrote a routine: by hand, or drafted by the AI coach. */
export const ROUTINE_AUTHORS = ['manual', 'ai'] as const
export type RoutineAuthor = (typeof ROUTINE_AUTHORS)[number]

export const DEFAULT_REST_SECONDS = 90
export const DEFAULT_STEP_KG = 2.5
export const MAX_REPS_FOR_MAX = 10
export const NOTE_MAX_LENGTH = 200

/** The most calories one workout can hold; the database refuses more. */
export const MAX_WORKOUT_KCAL = 5000

/** Open longer than this, a workout was probably forgotten, so Finish asks when it ended. */
export const LONG_WORKOUT_MINUTES = 4 * 60

/** Expected failures a use case returns instead of throwing; the screens turn them into words. */
export const FITNESS_ERRORS = [
  'not-found',
  'invalid-input',
  'already-exists',
  'no-open-workout',
  'workout-open',
  'no-body-weight',
  'no-routine',
  'no-exercises',
  'coach-unavailable',
  'coach-busy',
  'coach-failed',
  'signed-out',
] as const
export type FitnessError = (typeof FITNESS_ERRORS)[number]

/**
 * How an exercise is measured: weight and reps, or time held (planks, wall sits, dead hangs;
 * feedback of 17 Dec). Amendment to ADR-0005.
 */
export const EXERCISE_MEASURES = ['reps', 'time'] as const
export type ExerciseMeasure = (typeof EXERCISE_MEASURES)[number]

export const EXERCISE_MEASURE_LABELS: Record<ExerciseMeasure, string> = {
  reps: 'Weight and reps',
  time: 'Time held',
}

/** Longest hold that can be logged, in seconds. */
export const MAX_HOLD_SECONDS = 3600
