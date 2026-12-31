import type { BodyEntry } from './fitness-body-entry.entity'
import type { LiftSet, Workout } from './fitness-workout.entity'
import { describe, expect, it } from 'vitest'
import {
  applyRoutineDraft,
  bodyAsk,
  calorieAsk,
  calorieAskSchema,
  coachInjuries,
  formTipsAsk,
  formTipsAskSchema,
  formTipsSchema,
  routineAsk,
  routineAskSchema,
  routineDraftSchema,
  type RoutineDraft,
} from './fitness-coach.entity'
import { exerciseFromLibrary } from './fitness-exercise.entity'
import type { Injury } from './fitness-injury.entity'
import { latestMaxes, type RepMax } from './fitness-rep-max.entity'

const exercises = [
  exerciseFromLibrary('bench_press', 'bench'),
  exerciseFromLibrary('squat', 'squat'),
  exerciseFromLibrary('overhead_press', 'ohp'),
  { ...exerciseFromLibrary('dead_bug', 'bug') },
]

const maxes = latestMaxes([
  { id: 'm1', personId: 'p1', exerciseId: 'bench', reps: 3, weightKg: 70, testedOn: '2026-12-01' },
  { id: 'm2', personId: 'p1', exerciseId: 'squat', reps: 3, weightKg: 100, testedOn: '2026-12-01' },
] satisfies RepMax[])

const planned = (exerciseKey: string, percentOfMax: number | null = 75) => ({
  exerciseKey,
  sets: 3,
  repsLow: 6,
  repsHigh: 8,
  percentOfMax,
  restSeconds: 120,
  note: '',
})

const draft: RoutineDraft = {
  name: 'Upper lower',
  summary: 'Two days a week.',
  days: [
    { name: 'Upper', exercises: [planned('bench_press'), planned('overhead_press')] },
    { name: 'Lower', exercises: [planned('squat'), planned('dead_bug', null)] },
  ],
}

const injury = (overrides: Partial<Injury>): Injury => ({
  id: 'i1',
  personId: 'p1',
  area: 'shoulder',
  side: 'right',
  level: 'avoid',
  note: '',
  startedOn: '2026-11-01',
  healedOn: null,
  ...overrides,
})

let n = 0
const newId = () => `id${(n += 1)}`

describe('applyRoutineDraft', () => {
  it('works out starting weights from the maxes, rounded to the step', () => {
    const { days, removed } = applyRoutineDraft(draft, { exercises, maxes, injuries: [], newId })
    expect(removed).toEqual([])
    // Bench 3RM 70 -> e1RM 77 -> 75% = 57.75 -> 57.5. Squat 110 -> 82.5 -> 85 (5 kg steps).
    expect(days[0]?.exercises.map((e) => e.targetKg)).toEqual([57.5, null])
    expect(days[1]?.exercises.map((e) => e.targetKg)).toEqual([85, null])
  })

  it('drops lifts that load an area to avoid and says why', () => {
    const { days, removed } = applyRoutineDraft(draft, {
      exercises,
      maxes,
      injuries: [injury({})],
      newId,
    })
    expect(days.map((day) => day.name)).toEqual(['Lower'])
    expect(removed).toEqual([
      { exerciseKey: 'bench_press', name: 'Bench press', reason: 'loads your shoulder' },
      { exerciseKey: 'overhead_press', name: 'Overhead press', reason: 'loads your shoulder' },
    ])
  })

  it('keeps careful lifts lighter, with a note', () => {
    const { days } = applyRoutineDraft(
      { ...draft, days: [{ name: 'Upper', exercises: [planned('bench_press', 90)] }] },
      { exercises, maxes, injuries: [injury({ level: 'careful' })], newId },
    )
    const bench = days[0]?.exercises[0]
    // Capped at 70% of 77 = 53.9, rounded down to 52.5 so it stays under the cap.
    expect(bench?.targetKg).toBe(52.5)
    expect(bench?.note).toBe('Go lighter: your shoulder is marked careful.')
    // Nothing to lighten without a weight.
    const [press] = applyRoutineDraft(
      { ...draft, days: [{ name: 'Upper', exercises: [planned('overhead_press', null)] }] },
      { exercises, maxes, injuries: [injury({ level: 'careful' })], newId: () => 'x' },
    ).days
    expect(press?.exercises[0]?.note).toBe('Go easy: your shoulder is marked careful.')
  })

  it('drops exercises the coach made up', () => {
    const { removed } = applyRoutineDraft(
      {
        ...draft,
        days: [{ name: 'Day', exercises: [planned('bench_press'), planned('kettlebell_juggle')] }],
      },
      { exercises, maxes, injuries: [], newId },
    )
    expect(removed).toEqual([
      {
        exerciseKey: 'kettlebell_juggle',
        name: 'kettlebell_juggle',
        reason: 'not in your exercise list',
      },
    ])
  })
})

describe('coach schemas', () => {
  it('refuses a rep range upside down', () => {
    const bad = {
      ...draft,
      days: [{ name: 'Day', exercises: [{ ...planned('squat'), repsLow: 10, repsHigh: 5 }] }],
    }
    expect(routineDraftSchema.safeParse(bad).success).toBe(false)
  })

  it('needs at least one cue', () => {
    expect(formTipsSchema.safeParse({ cues: [], mistakes: [], injuryNotes: [] }).success).toBe(
      false,
    )
  })
})

const knee: Injury = {
  id: 'i1',
  personId: 'p1',
  area: 'knee',
  side: 'right',
  level: 'avoid',
  note: 'Physio says no deep squats',
  startedOn: '2026-10-01',
  healedOn: null,
}
const healedWrist: Injury = { ...knee, id: 'i2', area: 'wrist', healedOn: '2026-11-01' }

describe('coachInjuries', () => {
  it('keeps only current injuries, as area, side and level', () => {
    expect(coachInjuries([knee, healedWrist])).toEqual([
      { area: 'knee', side: 'right', level: 'avoid' },
    ])
  })

  it('can limit them to some areas', () => {
    expect(coachInjuries([knee], ['shoulder'])).toEqual([])
  })
})

const NO_BODY = { trained: [], feelings: null }

describe('routineAsk', () => {
  it('lists library lifts with their newest max and leaves notes behind', () => {
    const ask = routineAsk(
      { goal: 'muscle', daysPerWeek: 3, minutesPerSession: 45, note: '' },
      [...exercises, { ...exerciseFromLibrary('dip', 'dip'), libraryKey: null }],
      maxes,
      [knee],
      new Set(['bench']),
      NO_BODY,
    )
    expect(ask.lifts.filter((lift) => lift.known).map((lift) => lift.exerciseKey)).toEqual([
      'bench_press',
    ])
    expect(ask.lifts.map((lift) => [lift.exerciseKey, lift.max?.weightKg ?? null])).toEqual([
      ['bench_press', 70],
      ['squat', 100],
      ['overhead_press', null],
      ['dead_bug', null],
    ])
    expect(JSON.stringify(ask)).not.toContain('Physio')
    expect(routineAskSchema.safeParse(ask).success).toBe(true)
  })

  it('drops anything extra when the server checks it', () => {
    const ask = routineAsk(
      { goal: 'muscle', daysPerWeek: 3, minutesPerSession: 45, note: '' },
      exercises,
      new Map(),
      [],
      new Set(),
      NO_BODY,
    )
    const sneaky = { ...ask, injuries: [{ ...knee }] }
    const parsed = routineAskSchema.parse(sneaky)
    expect(parsed.injuries).toEqual([{ area: 'knee', side: 'right', level: 'avoid' }])
  })
})

describe('bodyAsk', () => {
  const workout = (id: string, day: number): Workout => ({
    id,
    personId: 'p1',
    kind: 'lift',
    name: 'Gym',
    routineDayId: null,
    startedAt: new Date(2026, 11, day, 18),
    endedAt: new Date(2026, 11, day, 19),
    note: '',
    calories: null,
  })
  const set = (workoutId: string, weightKg: number, setNo: number): LiftSet => ({
    id: `${workoutId}-${setNo}`,
    workoutId,
    exerciseId: 'bench',
    setNo,
    reps: 8,
    weightKg,
    doneAt: new Date(2026, 11, 29, 18, setNo),
  })
  const entry: BodyEntry = {
    id: 'e1',
    personId: 'p1',
    feltOn: '2026-12-29',
    marks: [{ part: 'chest', side: 'both', feeling: 'too_sore' }],
  }
  const ask = (sendFeelings: boolean, feltOn = entry.feltOn) =>
    bodyAsk({
      workouts: [workout('w1', 20), workout('w2', 29)],
      sets: [set('w1', 60, 1), set('w2', 62.5, 1), set('w2', 62.5, 2)],
      exercises,
      today: '2026-12-30',
      bodyEntries: [{ ...entry, feltOn }],
      sendFeelings,
    })

  it('sends sets of the last week by main muscle, and the latest check-in', () => {
    expect(ask(true)).toEqual({
      trained: [{ muscle: 'chest', sets: 2, weightWentUp: true }],
      feelings: { daysAgo: 1, marks: entry.marks },
    })
  })

  it('leaves feelings out when kept back, or more than three days old', () => {
    expect(ask(false).feelings).toBeNull()
    expect(ask(true, '2026-12-26').feelings).toBeNull()
  })
})

describe('formTipsAsk', () => {
  it('sends the lift and only the injuries in the areas it loads', () => {
    const squat = exerciseFromLibrary('squat', 'squat')
    const ask = formTipsAsk(squat, [knee, { ...knee, id: 'i3', area: 'shoulder' }])
    expect(ask).toEqual({
      exerciseName: 'Back squat',
      loadedAreas: ['knee', 'hip', 'lower_back'],
      injuries: [{ area: 'knee', side: 'right', level: 'avoid' }],
    })
    expect(formTipsAskSchema.safeParse(ask).success).toBe(true)
  })
})

describe('calorieAsk', () => {
  const run = {
    id: 'w1',
    personId: 'p1',
    kind: 'cardio' as const,
    name: 'Run',
    routineDayId: null,
    startedAt: new Date(2026, 11, 12, 7),
    endedAt: new Date(2026, 11, 12, 7, 0, 20),
    note: 'felt slow',
    calories: null,
  }

  it('sums sets per lift and copies cardio without notes', () => {
    const ask = calorieAsk({
      workout: { ...run, kind: 'lift', endedAt: null },
      sets: [
        {
          id: 's1',
          workoutId: 'w1',
          exerciseId: 'bench',
          setNo: 1,
          reps: 5,
          weightKg: 60,
          doneAt: run.startedAt,
        },
        {
          id: 's2',
          workoutId: 'w1',
          exerciseId: 'gone',
          setNo: 1,
          reps: 10,
          weightKg: 0,
          doneAt: run.startedAt,
        },
      ],
      cardio: [],
      exercises,
      bodyWeightKg: 72,
      now: new Date(2026, 11, 12, 7, 45),
    })
    expect(ask).toEqual({
      kind: 'lift',
      minutes: 45,
      bodyWeightKg: 72,
      lifts: [
        {
          name: 'Bench press',
          isBodyweight: false,
          sets: [
            {
              kg: 60,
              reps: 5,
              heldSeconds: null,
              effort: null,
              effortFrom: null,
              minutesSinceLastSet: null,
            },
          ],
        },
        {
          name: 'Lift',
          isBodyweight: false,
          sets: [
            {
              kg: 0,
              reps: 10,
              heldSeconds: null,
              effort: null,
              effortFrom: null,
              minutesSinceLastSet: 0,
            },
          ],
        },
      ],
      cardio: [],
    })
  })

  it('sends every set in order, so warm-ups, holds and effort can be told apart', () => {
    const at = (day: number, minute: number) => new Date(2026, 11, day, 7, minute)
    const row = { workoutId: 'w1', setNo: 1, reps: 8, weightKg: 60, exerciseId: 'bench' }
    const plank = exerciseFromLibrary('plank', 'plank')
    const ask = calorieAsk({
      workout: { ...run, kind: 'lift' },
      sets: [
        { ...row, id: 'b', setNo: 2, doneAt: at(12, 5) },
        { ...row, id: 'a', weightKg: 20, effort: 'easy', doneAt: at(12, 2) },
        {
          ...row,
          id: 'p',
          exerciseId: 'plank',
          reps: 0,
          weightKg: 5,
          durationSeconds: 45,
          doneAt: at(12, 9),
        },
      ],
      history: [{ ...row, id: 'old', workoutId: 'w0', effort: 'hard', doneAt: at(5, 0) }],
      cardio: [],
      exercises: [...exercises, plank],
      bodyWeightKg: 60,
      now: new Date(),
    })
    expect(ask.lifts).toEqual([
      {
        name: 'Bench press',
        isBodyweight: false,
        sets: [
          {
            kg: 20,
            reps: 8,
            heldSeconds: null,
            effort: 'easy',
            effortFrom: 'said',
            minutesSinceLastSet: null,
          },
          {
            kg: 60,
            reps: 8,
            heldSeconds: null,
            effort: 'hard',
            effortFrom: 'last time',
            minutesSinceLastSet: 3,
          },
        ],
      },
      {
        name: 'Plank',
        isBodyweight: true,
        sets: [
          {
            kg: 5,
            reps: 0,
            heldSeconds: 45,
            effort: null,
            effortFrom: null,
            minutesSinceLastSet: 4,
          },
        ],
      },
    ])
    expect(calorieAskSchema.safeParse(ask).success).toBe(true)
  })

  it('never says a workout took less than a minute', () => {
    const ask = calorieAsk({
      workout: run,
      sets: [],
      cardio: [
        {
          id: 'c1',
          workoutId: 'w1',
          activity: 'run',
          durationSeconds: 1210,
          distanceMeters: 3000,
          avgHeartRate: 158,
        },
        {
          id: 'c2',
          workoutId: 'w1',
          activity: 'dance',
          durationSeconds: 3600,
          distanceMeters: null,
          avgHeartRate: null,
          intensity: 'hard',
          danceStyle: 'cypher',
          activePercent: 30,
        },
      ],
      exercises,
      bodyWeightKg: null,
      now: new Date(),
    })
    expect(ask.minutes).toBe(1)
    expect(ask.cardio).toEqual([
      {
        activity: 'run',
        durationSeconds: 1210,
        distanceMeters: 3000,
        kmPerHour: 8.9,
        avgHeartRate: 158,
        intensity: null,
        danceStyle: null,
        dancingPercent: null,
      },
      {
        activity: 'dance',
        durationSeconds: 3600,
        distanceMeters: null,
        kmPerHour: null,
        avgHeartRate: null,
        intensity: 'hard',
        danceStyle: 'cypher',
        dancingPercent: 30,
      },
    ])
    expect(JSON.stringify(ask)).not.toContain('felt slow')
    expect(calorieAskSchema.safeParse(ask).success).toBe(true)
  })
})
