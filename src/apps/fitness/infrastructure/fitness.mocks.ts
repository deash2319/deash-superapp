import type { FitnessSeed } from '../application/fitness-rows.memory-repository'
import { exerciseFromLibrary, type LibraryKey } from '../domain/fitness-exercise.entity'
import type { RoutineDay, RoutineExercise } from '../domain/fitness-routine.entity'
import { startOfWeek, type LiftSet, type Workout } from '../domain/fitness-workout.entity'

/** Whose training the sample data is; the real app uses the signed-in person. */
export const MOCK_PERSON_ID = 'mock-person'

const LIFTS: LibraryKey[] = [
  'bench_press',
  'incline_db_press',
  'overhead_press',
  'triceps_pushdown',
  'barbell_row',
  'lat_pulldown',
  'face_pull',
  'biceps_curl',
  'squat',
  'romanian_deadlift',
  'leg_press',
  'calf_raise',
  'deadlift',
  // A hold, so the sample shows a timed exercise too.
  'plank',
]

const isoDay = (date: Date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')

const addDays = (date: Date, days: number) => {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

const at = (day: Date, hour: number, minute = 0) =>
  new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute)

const HEAVY: LibraryKey[] = ['squat', 'deadlift', 'bench_press']

const plan = (
  key: LibraryKey,
  sets: number,
  [repsLow, repsHigh]: [number, number],
  targetKg: number,
): RoutineExercise => ({
  id: `re-${key}`,
  exerciseId: `ex-${key}`,
  sets,
  repsLow,
  repsHigh,
  targetKg,
  restSeconds: HEAVY.includes(key) ? 150 : 90,
  note: '',
})

const DAYS: RoutineDay[] = [
  {
    id: 'day-push',
    name: 'Push day',
    exercises: [
      plan('bench_press', 3, [6, 8], 57.5),
      plan('overhead_press', 3, [6, 8], 35),
      plan('incline_db_press', 3, [8, 10], 20),
      plan('triceps_pushdown', 3, [10, 12], 25),
    ],
  },
  {
    id: 'day-pull',
    name: 'Pull day',
    exercises: [
      plan('barbell_row', 3, [6, 8], 50),
      plan('lat_pulldown', 3, [8, 10], 50),
      plan('face_pull', 3, [12, 15], 15),
      plan('biceps_curl', 3, [10, 12], 10),
    ],
  },
  {
    id: 'day-legs',
    name: 'Leg day',
    exercises: [
      plan('squat', 3, [5, 6], 75),
      plan('romanian_deadlift', 3, [8, 10], 60),
      plan('leg_press', 3, [10, 12], 120),
      plan('calf_raise', 3, [12, 15], 60),
    ],
  },
]

/** Bench top sets over the last five push days, rising as in the design's chart. */
const BENCH_HISTORY = [52.5, 55, 55, 57.5, 60]

const MAXES: [LibraryKey, number][] = [
  ['bench_press', 67.5],
  ['squat', 90],
  ['deadlift', 110],
  ['overhead_press', 42.5],
  ['barbell_row', 62.5],
]

const finishedLift = (id: string, day: Date, routineDay: RoutineDay): Workout => ({
  id,
  personId: MOCK_PERSON_ID,
  kind: 'lift',
  name: routineDay.name,
  routineDayId: routineDay.id,
  startedAt: at(day, 18, 30),
  endedAt: at(day, 19, 35),
  note: '',
  calories: { kcal: 380, source: 'formula' },
})

const setsFor = (
  workoutId: string,
  key: LibraryKey,
  weightKg: number,
  reps: number[],
  doneAt: (index: number) => Date,
): LiftSet[] =>
  reps.map((count, index) => ({
    id: `${workoutId}-${key}-${index + 1}`,
    workoutId,
    exerciseId: `ex-${key}`,
    setNo: index + 1,
    reps: count,
    weightKg,
    doneAt: doneAt(index),
  }))

/** Five earlier weeks of push, pull and legs on Monday, Wednesday and Friday. */
const pastWeeks = (monday: Date) =>
  BENCH_HISTORY.flatMap((benchKg, week) => {
    const [push, pull, legs] = [0, 2, 4].map((offset) => addDays(monday, offset - 7 * (5 - week)))
    const [pushDay, pullDay, legDay] = DAYS
    if (!push || !pull || !legs || !pushDay || !pullDay || !legDay) return []
    const minutesIn = (day: Date) => (index: number) => at(day, 18, 40 + index * 4)
    return [
      {
        workouts: [
          finishedLift(`w${week}-push`, push, pushDay),
          finishedLift(`w${week}-pull`, pull, pullDay),
          finishedLift(`w${week}-legs`, legs, legDay),
        ],
        sets: [
          ...setsFor(`w${week}-push`, 'bench_press', benchKg, [8, 8, 8], minutesIn(push)),
          ...setsFor(`w${week}-push`, 'overhead_press', 32.5, [8, 7, 7], minutesIn(push)),
          ...setsFor(`w${week}-pull`, 'barbell_row', 45 + week * 2.5, [8, 8, 7], minutesIn(pull)),
          ...setsFor(`w${week}-legs`, 'squat', 70 + week * 2.5, [6, 6, 5], minutesIn(legs)),
        ],
      },
    ]
  })

/**
 * Six weeks into a push, pull, legs routine and part-way through today's push day: two bench
 * sets done, a run two days ago, a careful left shoulder and a few 3-rep maxes.
 */
export const createFitnessMocks = (now: Date): FitnessSeed => {
  const monday = startOfWeek(now)
  const past = pastWeeks(monday)
  const runEnd = at(addDays(now, -2), 7, 20)

  const today: Workout = {
    id: 'today',
    personId: MOCK_PERSON_ID,
    kind: 'lift',
    name: 'Push day',
    routineDayId: 'day-push',
    startedAt: new Date(now.getTime() - 25 * 60_000),
    endedAt: null,
    note: '',
    calories: null,
  }
  const run: Workout = {
    id: 'run-1',
    personId: MOCK_PERSON_ID,
    kind: 'cardio',
    name: 'Run',
    routineDayId: null,
    startedAt: new Date(runEnd.getTime() - 1210_000),
    endedAt: runEnd,
    note: '',
    calories: { kcal: 216, source: 'formula' },
  }

  return {
    exercises: LIFTS.map((key) => exerciseFromLibrary(key, `ex-${key}`)),
    workouts: [...past.flatMap((week) => week.workouts), run, today],
    liftSets: [
      ...past.flatMap((week) => week.sets),
      ...setsFor(
        'today',
        'bench_press',
        62.5,
        [8, 8],
        (i) => new Date(now.getTime() - (12 - i * 5) * 60_000),
      ),
    ],
    cardioEntries: [
      {
        id: 'run-1-entry',
        workoutId: 'run-1',
        activity: 'run',
        durationSeconds: 1210,
        distanceMeters: 3000,
        avgHeartRate: 158,
      },
    ],
    routines: [
      {
        id: 'routine-ppl',
        personId: MOCK_PERSON_ID,
        name: 'Push, pull, legs',
        goal: 'strength',
        daysPerWeek: 3,
        startedOn: isoDay(addDays(monday, -35)),
        madeBy: 'manual',
        summary: 'Three days a week. Add weight once every set reaches the top of its range.',
        isActive: true,
        days: DAYS,
      },
    ],
    repMaxes: MAXES.map(([key, weightKg]) => ({
      id: `max-${key}`,
      personId: MOCK_PERSON_ID,
      exerciseId: `ex-${key}`,
      reps: 3,
      weightKg,
      testedOn: isoDay(addDays(monday, -35)),
    })),
    injuries: [
      {
        id: 'injury-shoulder',
        personId: MOCK_PERSON_ID,
        area: 'shoulder',
        side: 'left',
        level: 'careful',
        note: 'Twinges on wide-grip pressing',
        startedOn: isoDay(addDays(monday, -20)),
        healedOn: null,
      },
    ],
    // Made up, three days ago; today has none yet.
    bodyEntries: [
      {
        id: 'body-3',
        personId: MOCK_PERSON_ID,
        feltOn: isoDay(addDays(now, -3)),
        marks: [
          { part: 'quads', side: 'both', feeling: 'good_sore' },
          { part: 'lower_back', side: 'both', feeling: 'too_sore' },
        ],
      },
    ],
    bodyWeights: [14, 7, 0].map((daysAgo, index) => ({
      id: `weight-${daysAgo}`,
      personId: MOCK_PERSON_ID,
      measuredOn: isoDay(addDays(now, -daysAgo)),
      weightKg: 73 - index * 0.3,
    })),
  }
}
