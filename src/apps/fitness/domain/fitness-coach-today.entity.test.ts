import { describe, expect, it } from 'vitest'
import {
  recentTraining,
  todayAsk,
  todayAskSchema,
  todayRequestSchema,
} from './fitness-coach-today.entity'
import { exerciseFromLibrary } from './fitness-exercise.entity'
import type { CardioEntry, LiftSet, Workout } from './fitness-workout.entity'

const NOW = new Date(2026, 11, 30, 18)
const at = (day: number, hour = 18) => new Date(2026, 11, day, hour)

const workout = (id: string, day: number, over: Partial<Workout> = {}): Workout => ({
  id,
  personId: 'p1',
  kind: 'lift',
  name: 'Name that stays in the app',
  routineDayId: null,
  startedAt: at(day),
  endedAt: at(day, 19),
  note: 'Note that stays in the app',
  calories: null,
  ...over,
})
const set = (workoutId: string, setNo: number, over: Partial<LiftSet> = {}): LiftSet => ({
  id: `${workoutId}-${setNo}`,
  workoutId,
  exerciseId: 'bench',
  setNo,
  reps: 8,
  weightKg: 60,
  doneAt: at(28),
  ...over,
})
const run: CardioEntry = {
  id: 'c1',
  workoutId: 'w2',
  activity: 'run',
  durationSeconds: 1800,
  distanceMeters: 5000,
  avgHeartRate: null,
  intensity: 'hard',
}
const exercises = [exerciseFromLibrary('bench_press', 'bench')]

describe('recentTraining', () => {
  it('sums up the last two weeks, newest first, with no names or notes', () => {
    const recent = recentTraining({
      workouts: [
        workout('w0', 10),
        workout('w1', 28),
        workout('w2', 29, { kind: 'cardio' }),
        workout('w3', 30, { endedAt: null }),
      ],
      sets: [
        set('w0', 1),
        set('w1', 1, { weightKg: 20 }),
        set('w1', 2, { reps: 5, effort: 'hard' }),
        set('w3', 1),
      ],
      cardio: [run],
      exercises,
      now: NOW,
    })
    expect(recent).toEqual([
      {
        daysAgo: 1,
        minutes: 60,
        lifts: [],
        cardio: [{ activity: 'run', minutes: 30, intensity: 'hard' }],
      },
      {
        daysAgo: 2,
        minutes: 60,
        lifts: [
          {
            name: 'Bench press',
            muscleGroup: 'chest',
            sets: 2,
            topKg: 60,
            topReps: 5,
            heldSeconds: null,
            effort: 'hard',
          },
        ],
        cardio: [],
      },
    ])
  })
})

describe('todayAsk', () => {
  it('holds the request, lifts, bare injuries and recent training, and passes its own check', () => {
    const ask = todayAsk({
      body: { trained: [], feelings: null },
      request: { focus: 'push', minutes: 45, note: '' },
      lifts: exercises,
      maxes: new Map([['bench', { reps: 3, weightKg: 70 }]]),
      injuries: [
        {
          id: 'i1',
          personId: 'p1',
          area: 'knee',
          side: 'left',
          level: 'careful',
          note: 'Private',
          startedOn: '2026-12-01',
          healedOn: null,
        },
      ],
      knownIds: new Set(['bench']),
      recent: recentTraining({
        workouts: [workout('w1', 28)],
        sets: [set('w1', 1)],
        cardio: [],
        exercises,
        now: NOW,
      }),
    })
    expect(ask.lifts[0]).toMatchObject({ exerciseKey: 'bench_press', known: true })
    expect(ask.injuries).toEqual([{ area: 'knee', side: 'left', level: 'careful' }])
    expect(ask.recent).toHaveLength(1)
    expect(JSON.stringify(ask)).not.toMatch(/Private|stays in the app/)
    expect(todayAskSchema.safeParse(ask).success).toBe(true)
  })
})

describe('todayRequestSchema', () => {
  it('takes 20 to 180 minutes and a known focus', () => {
    const ok = (minutes: number, focus = 'legs') =>
      todayRequestSchema.safeParse({ focus, minutes, note: '' }).success
    expect([ok(20), ok(180), ok(19), ok(181), ok(60, 'toes')]).toEqual([
      true,
      true,
      false,
      false,
      false,
    ])
  })
})
