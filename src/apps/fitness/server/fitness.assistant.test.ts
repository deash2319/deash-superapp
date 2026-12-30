// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { EMPTY_OVERVIEW, type FitnessOverview } from '../application/fitness-get-overview.use-case'
import type { Exercise } from '../domain/fitness-exercise.entity'
import type { LiftSet, Workout } from '../domain/fitness-workout.entity'
import {
  createFitnessAssistantSource,
  forBoth,
  RECENT_WORKOUTS,
  summariseProgress,
  summariseRecent,
} from './fitness.assistant'

// The reads ask the database as the signed-in person. Here every list holds both people's
// rows, as RLS returns them to a household member, and the hub names the other person.
const db = vi.hoisted(() => ({
  getViewer: vi.fn(),
  getHubContext: vi.fn(),
  rows: {} as Record<string, unknown[]>,
}))
vi.mock('@/lib/auth/viewer', () => ({ getViewer: db.getViewer }))
vi.mock('@/lib/hub-context/hub-context.queries', () => ({ getHubContext: db.getHubContext }))
vi.mock('../infrastructure/fitness-rows.supabase-repository', () => ({
  createSupabaseFitnessRepositories: (_: unknown, { userId }: { userId: string }) =>
    Object.fromEntries(
      [
        'exercises',
        'workouts',
        'liftSets',
        'cardioEntries',
        'routines',
        'repMaxes',
        'injuries',
        'bodyWeights',
        'bodyEntries',
      ].map((key) => [
        key,
        {
          // The real lists read only the rows of the id they are given; shared rows have none.
          list: async () =>
            (db.rows[key] ?? []).filter((row) => {
              const { personId } = row as { personId?: string }
              return personId === undefined || personId === userId
            }),
        },
      ]),
    ),
}))

const ZONE = 'Asia/Singapore'
const now = new Date('2026-12-21T12:00:00Z')
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000)

const bench: Exercise = {
  id: 'x-bench',
  name: 'Bench press',
  category: 'compound',
  muscleGroup: 'chest',
  equipment: 'barbell',
  loadedAreas: [],
  stepKg: 2.5,
  libraryKey: null,
} as unknown as Exercise

const workout = (
  id: string,
  personId: string,
  startedAt: Date,
  fields: Partial<Workout> = {},
): Workout => ({
  id,
  personId,
  kind: 'lift',
  name: 'Push day',
  routineDayId: null,
  startedAt,
  endedAt: new Date(startedAt.getTime() + 60 * 60_000),
  note: 'private note',
  calories: { kcal: 300, source: 'formula' },
  ...fields,
})

const set = (
  id: string,
  workoutId: string,
  setNo: number,
  weightKg: number,
  reps: number,
  doneAt: Date,
): LiftSet => ({
  id,
  workoutId,
  exerciseId: bench.id,
  setNo,
  reps,
  weightKg,
  doneAt,
})

const mine: FitnessOverview = {
  ...EMPTY_OVERVIEW,
  exercises: [bench],
  workouts: [
    workout('w2', 'deon', daysAgo(2)),
    workout('w1', 'deon', daysAgo(10)),
    workout('w0', 'deon', daysAgo(30)),
  ],
  liftSets: [
    set('s1', 'w2', 1, 60, 8, daysAgo(2)),
    set('s2', 'w2', 2, 60, 7, daysAgo(2)),
    set('s3', 'w1', 1, 65, 5, daysAgo(10)),
  ],
  cardioEntries: [],
  bodyWeights: [
    { id: 'bw2', personId: 'deon', measuredOn: '2026-12-20', weightKg: 70 },
    { id: 'bw1', personId: 'deon', measuredOn: '2026-11-01', weightKg: 72 },
  ],
  injuries: [
    {
      id: 'i1',
      personId: 'deon',
      area: 'shoulder',
      side: 'left',
      level: 'careful',
      note: 'x',
      startedOn: '2026-12-01',
      healedOn: null,
    },
    {
      id: 'i2',
      personId: 'deon',
      area: 'knee',
      side: 'right',
      level: 'avoid',
      note: 'y',
      startedOn: '2026-10-01',
      healedOn: '2026-11-01',
    },
  ] as FitnessOverview['injuries'],
  repMaxes: [
    {
      id: 'r1',
      personId: 'deon',
      exerciseId: bench.id,
      reps: 3,
      weightKg: 70,
      testedOn: '2026-12-01',
    },
  ],
}

const context = { now, timeZone: ZONE }

describe('summariseRecent', () => {
  it('lists the last two weeks of workouts, newest first, with sets and counts', () => {
    const recent = summariseRecent(mine, context)
    expect(recent.workoutsLast7Days).toBe(1)
    expect(recent.workoutsLast14Days).toBe(2)
    expect(recent.lastWorkoutOn).toBe('2026-12-19')
    expect(recent.workouts[0]).toEqual({
      date: '2026-12-19',
      name: 'Push day',
      kind: 'lift',
      minutes: 60,
      inProgress: false,
      calories: 300,
      lifts: [{ exercise: 'Bench press', sets: '60 kg × 8, 7' }],
      cardio: [],
    })
  })

  it('lists cardio with minutes and kilometres', () => {
    const run: FitnessOverview = {
      ...EMPTY_OVERVIEW,
      workouts: [workout('w9', 'deon', daysAgo(1), { kind: 'cardio', name: 'Run', endedAt: null })],
      cardioEntries: [
        {
          id: 'c1',
          workoutId: 'w9',
          activity: 'run',
          durationSeconds: 1800,
          distanceMeters: 5230,
          avgHeartRate: null,
          intensity: 'easy',
        },
      ],
    }
    expect(summariseRecent(run, context).workouts[0]).toMatchObject({
      inProgress: true,
      cardio: [{ activity: 'Run', minutes: 30, km: 5.2, intensity: 'Easy' }],
    })
  })

  it('caps the list and keeps ids and notes out', () => {
    const many: FitnessOverview = {
      ...EMPTY_OVERVIEW,
      workouts: Array.from({ length: 20 }, (_, i) => workout(`w${i}`, 'deon', daysAgo(i / 2))),
    }
    const recent = summariseRecent(many, context)
    expect(recent.workouts).toHaveLength(RECENT_WORKOUTS)
    expect(JSON.stringify(recent)).not.toContain('private note')
    expect(JSON.stringify(recent)).not.toContain('w1')
  })

  it('says when there is nothing logged', () => {
    expect(summariseRecent(EMPTY_OVERVIEW, context)).toEqual({
      workoutsLast7Days: 0,
      workoutsLast14Days: 0,
      lastWorkoutOn: null,
      workouts: [],
    })
  })
})

describe('summariseProgress', () => {
  it('gives the longest hold for a timed exercise', () => {
    const plank = { ...bench, id: 'plank', name: 'Plank', measure: 'time' as const }
    const progress = summariseProgress(
      {
        ...mine,
        exercises: [plank],
        liftSets: [
          { ...set('h1', 'w2', 1, 0, 0, daysAgo(2)), exerciseId: 'plank', durationSeconds: 40 },
          { ...set('h2', 'w2', 2, 0, 0, daysAgo(2)), exerciseId: 'plank', durationSeconds: 55 },
        ],
      },
      context,
    )
    expect(progress.bestLifts[0]).toMatchObject({ exercise: 'Plank', heldSeconds: 55 })
  })

  it('gives the best lift, tested maxes, body weight and current injuries', () => {
    expect(summariseProgress(mine, context)).toEqual({
      routine: null,
      bestLifts: [{ exercise: 'Bench press', heaviestKg: 65, reps: 5, on: '2026-12-11' }],
      testedMaxes: [
        {
          exercise: 'Bench press',
          reps: 3,
          kg: 70,
          estimatedOneRepMaxKg: 77,
          testedOn: '2026-12-01',
        },
      ],
      bodyWeight: {
        latestKg: 70,
        latestOn: '2026-12-20',
        firstLoggedKg: 72,
        firstLoggedOn: '2026-11-01',
        entries: 2,
      },
      currentInjuries: [
        { area: 'shoulder', side: 'left', level: 'careful', startedOn: '2026-12-01' },
      ],
    })
  })

  it('names the active routine and its days', () => {
    const planned: FitnessOverview = {
      ...EMPTY_OVERVIEW,
      routine: {
        id: 'r',
        personId: 'deon',
        name: 'PPL',
        goal: 'muscle',
        daysPerWeek: 3,
        startedOn: '2026-12-01',
        madeBy: 'ai',
        summary: '',
        isActive: true,
        days: [
          { id: 'd1', name: 'Push', exercises: [] },
          { id: 'd2', name: 'Pull', exercises: [] },
        ],
      } as FitnessOverview['routine'],
    }
    expect(summariseProgress(planned, context).routine).toEqual({
      name: 'PPL',
      goal: 'Build muscle',
      daysPerWeek: 3,
      startedOn: '2026-12-01',
      days: ['Push', 'Pull'],
    })
  })
})

describe('forBoth', () => {
  it('labels the asker’s training and the other person’s with their name', () => {
    const count = (o: FitnessOverview) => ({ workouts: o.workouts.length })
    expect(forBoth({ own: mine, other: { name: 'Ash', overview: EMPTY_OVERVIEW } }, count)).toEqual(
      {
        asker: { workouts: 3 },
        otherPerson: { name: 'Ash', workouts: 0 },
      },
    )
    expect(forBoth({ own: mine, other: null }, count).otherPerson).toBeNull()
  })
})

describe('fitness assistant source', () => {
  const source = createFitnessAssistantSource({ slug: 'fitness', name: 'Fitness' })

  it('offers two reads under its own slug', () => {
    expect(source.reads.map((read) => read.id)).toEqual(['fitness.recent', 'fitness.progress'])
    expect(source.suggestions.length).toBeGreaterThan(0)
  })

  it('reads both people’s workouts, each person’s own rows under their own label', async () => {
    db.getViewer.mockResolvedValue({
      ok: true,
      value: { userId: 'deon', householdId: 'h', client: {} },
    })
    db.getHubContext.mockResolvedValue({
      members: [
        { id: 'deon', name: 'Deon', colour: null, isYou: true },
        { id: 'ash', name: 'Ash', colour: null, isYou: false },
      ],
    })
    db.rows = {
      exercises: [bench],
      workouts: [
        workout('wd', 'deon', daysAgo(1), { name: 'Deon push' }),
        workout('wa', 'ash', daysAgo(1), { name: 'Ash legs' }),
      ],
    }
    const result = (await source.reads[0]?.run(context)) as ReturnType<
      typeof forBoth<ReturnType<typeof summariseRecent>>
    >
    expect(result.asker.workouts.map((w) => w.name)).toEqual(['Deon push'])
    expect(result.otherPerson?.name).toBe('Ash')
    expect(result.otherPerson?.workouts.map((w) => w.name)).toEqual(['Ash legs'])
  })

  it('reads only the asker when there is nobody else in the household', async () => {
    db.getViewer.mockResolvedValue({
      ok: true,
      value: { userId: 'deon', householdId: 'h', client: {} },
    })
    db.getHubContext.mockResolvedValue(null)
    db.rows = { workouts: [workout('wd', 'deon', daysAgo(1))] }
    const result = (await source.reads[1]?.run(context)) as { otherPerson: unknown }
    expect(result.otherPerson).toBeNull()
  })

  it('throws when nobody is signed in, so Ask reports the read as failed', async () => {
    db.getViewer.mockResolvedValue({ ok: false, error: 'signed-out' })
    await expect(source.reads[0]?.run(context)).rejects.toThrow('signed-out')
  })
})
