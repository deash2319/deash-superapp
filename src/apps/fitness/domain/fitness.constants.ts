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

/** Muscles a check-in can mark and a lift works, from the top down. */
export const MUSCLES = [
  'traps',
  'shoulders',
  'chest',
  'upper_back',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'side_abs',
  'lower_back',
  'glutes',
  'inner_thighs',
  'quads',
  'hamstrings',
  'shins',
  'calves',
] as const
export type Muscle = (typeof MUSCLES)[number]

/** Joints a check-in can mark, only as hurting. */
export const JOINTS = ['neck', 'elbow', 'wrist', 'hip', 'knee', 'ankle'] as const
export type Joint = (typeof JOINTS)[number]

export const BODY_PARTS = [...JOINTS, ...MUSCLES] as const
export type BodyPart = (typeof BODY_PARTS)[number]

/**
 * How a part feels. A part nobody marked feels normal. Being sore is not a score: it says little
 * about how good a workout was, and fades as a lift gets familiar.
 */
export const FEELINGS = ['good_sore', 'too_sore', 'unworked', 'hurts'] as const
export type Feeling = (typeof FEELINGS)[number]

/** Where an injury can be: the areas lifts load, and since 30 Dec 2026 any other muscle. */
export const INJURY_AREAS = [
  ...BODY_AREAS,
  'traps',
  'chest',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'side_abs',
  'glutes',
  'inner_thighs',
  'quads',
  'hamstrings',
  'shins',
  'calves',
] as const
export type InjuryArea = (typeof INJURY_AREAS)[number]

export const INJURY_AREA_LABELS: Record<InjuryArea, string> = {
  ...BODY_AREA_LABELS,
  traps: 'Traps',
  chest: 'Chest',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearm',
  abs: 'Abs',
  side_abs: 'Side abs',
  glutes: 'Glutes',
  inner_thighs: 'Inner thigh',
  quads: 'Quads',
  hamstrings: 'Hamstring',
  shins: 'Shin',
  calves: 'Calf',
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

/** How hard cardio was, by how easily you could talk; dancing means while dancing. */
export const CARDIO_INTENSITIES = ['easy', 'moderate', 'hard'] as const
export type CardioIntensity = (typeof CARDIO_INTENSITIES)[number]

export const CARDIO_INTENSITY_LABELS: Record<CardioIntensity, string> = {
  easy: 'Easy',
  moderate: 'Moderate',
  hard: 'Hard',
}

export const CARDIO_INTENSITY_HINTS: Record<CardioIntensity, string> = {
  easy: 'You could chat the whole time.',
  moderate: 'You could only say short sentences.',
  hard: 'You could barely talk.',
}

/** How hard a set was, by how many more clean reps were left. Optional on every set. */
export const SET_EFFORTS = ['easy', 'moderate', 'hard'] as const
export type SetEffort = (typeof SET_EFFORTS)[number]

export const SET_EFFORT_LABELS: Record<SetEffort, string> = {
  easy: 'Easy',
  moderate: 'Moderate',
  hard: 'Hard',
}

export const SET_EFFORT_HINTS: Record<SetEffort, string> = {
  easy: '4 or more reps left in you.',
  moderate: '2 or 3 reps left in you.',
  hard: 'Nothing left, or 1 rep.',
}

/**
 * Cardio activities: what each is measured in besides time, and its MET value (energy use as a
 * multiple of rest) at each intensity, from the 2024 Compendium of Physical Activities. A walk,
 * run or ride with a distance goes by its speed instead (`fitness-calories.entity.ts`). The
 * Compendium has no light rowing, elliptical or intervals, and no "other": those are our own
 * guesses, set below its moderate values.
 *
 * `share` is for a session that stops and starts: what the person calls the time they were not
 * standing about, and how much of it there usually is, as a starting point to change. For a dance
 * that depends on its type (`DANCE_STYLES`).
 */
export const CARDIO_ACTIVITIES = {
  // 12020, 12050, 12070
  run: { label: 'Run', distanceUnit: 'km', met: { easy: 7.5, moderate: 9.3, hard: 11 } },
  // 17152, 17190, 17200
  walk: { label: 'Walk', distanceUnit: 'km', met: { easy: 2.8, moderate: 3.8, hard: 4.8 } },
  // 01015, 01016, 01017
  cycle: { label: 'Cycle', distanceUnit: 'km', met: { easy: 4.3, moderate: 7, hard: 9 } },
  // our own, 02071, 02072
  row: { label: 'Row', distanceUnit: 'km', met: { easy: 4, moderate: 5, hard: 7.5 } },
  // 18240, 18290, 18230
  swim: { label: 'Swim', distanceUnit: 'm', met: { easy: 5.8, moderate: 8, hard: 9.8 } },
  // 03078, 03012, 03031: while dancing, without the pauses a class or cypher has
  dance: {
    label: 'Dance',
    distanceUnit: null,
    met: { easy: 4.5, moderate: 6.8, hard: 9.8 },
    share: { verb: 'dancing', percent: 60 },
  },
  // 15050, 15055, 15040: a game counts as hard
  basketball: {
    label: 'Basketball',
    distanceUnit: null,
    met: { easy: 6, moderate: 7.5, hard: 8 },
    share: { verb: 'moving', percent: 60 },
  },
  // our own, 02048, 02049
  elliptical: { label: 'Elliptical', distanceUnit: null, met: { easy: 4, moderate: 5, hard: 9 } },
  // our own, 02210, 02214
  hiit: { label: 'HIIT', distanceUnit: null, met: { easy: 5, moderate: 7, hard: 11 } },
  other: {
    label: 'Other',
    distanceUnit: null,
    met: { easy: 4, moderate: 6, hard: 8 },
    share: { verb: 'moving', percent: 100 },
  },
} as const satisfies Record<
  string,
  {
    label: string
    distanceUnit: 'km' | 'm' | null
    met: Record<CardioIntensity, number>
    share?: { verb: string; percent: number }
  }
>
export type CardioActivity = keyof typeof CARDIO_ACTIVITIES

/** The share of its time an activity is asked about, or null when it is not. */
export const shareOf = (activity: CardioActivity) => {
  const kind = CARDIO_ACTIVITIES[activity]
  return 'share' in kind ? kind.share : null
}
export const CARDIO_ACTIVITY_KEYS = Object.keys(CARDIO_ACTIVITIES) as CardioActivity[]

/**
 * Kinds of dance session, with the share of it usually spent dancing: a starting point to change,
 * since a cypher is mostly watching others and choreography is danced nearly throughout.
 */
export const DANCE_STYLES = {
  cypher: { label: 'Cypher', activePercent: 30 },
  class: { label: 'Class', activePercent: 60 },
  choreography: { label: 'Choreography', activePercent: 80 },
  other: { label: 'Other', activePercent: 60 },
} as const
export type DanceStyle = keyof typeof DANCE_STYLES
export const DANCE_STYLE_KEYS = Object.keys(DANCE_STYLES) as DanceStyle[]

export const MIN_ACTIVE_PERCENT = 10

/** MET of resting, taken off every figure so only active calories count. */
export const RESTING_MET = 1

/** MET of standing quietly: the time in a dance or a game not spent dancing or moving. */
export const STANDING_MET = 1.3

/**
 * MET for resistance training across a whole session, rests included, by how hard its sets were:
 * Compendium 02054, 02052 and 02050. With nothing said it counts as easy, the usual session.
 */
export const LIFTING_METS: Record<SetEffort, number> = { easy: 3.5, moderate: 5, hard: 6 }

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

/** What a workout for today should train; `any` leaves it to the coach. */
export const TODAY_FOCUSES = {
  any: 'Let the coach pick',
  upper: 'Upper body',
  legs: 'Legs',
  push: 'Push',
  pull: 'Pull',
  core: 'Core',
  full: 'Full body',
} as const
export type TodayFocus = keyof typeof TODAY_FOCUSES
export const TODAY_FOCUS_KEYS = Object.keys(TODAY_FOCUSES) as TodayFocus[]

/** Who wrote a routine: by hand, or drafted by the AI coach. */
export const ROUTINE_AUTHORS = ['manual', 'ai'] as const
export type RoutineAuthor = (typeof ROUTINE_AUTHORS)[number]

export const DEFAULT_REST_SECONDS = 90
export const DEFAULT_STEP_KG = 2.5
export const MAX_REPS_FOR_MAX = 10
export const NOTE_MAX_LENGTH = 200

/** The most calories one workout can hold; the database refuses more. */
export const MAX_WORKOUT_KCAL = 5000

/** How far ahead of the server's clock a phone's time may be before it is not believed. */
export const CLOCK_SLACK_MS = 5 * 60 * 1000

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
