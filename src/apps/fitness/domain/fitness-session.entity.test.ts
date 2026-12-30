import { describe, expect, it } from 'vitest'
import type { Routine } from './fitness-routine.entity'
import {
  lastCardioActivity,
  lastTimeText,
  sessionExercises,
  suggestionFor,
  topSetHistory,
} from './fitness-session.entity'
import type { LiftSet, Workout } from './fitness-workout.entity'

const workout = (id: string, day: number, endedAt: Date | null = new Date(2026, 11, day, 19)) =>
  ({
    id,
    personId: 'p1',
    kind: 'lift',
    name: 'Push day',
    routineDayId: 'd1',
    startedAt: new Date(2026, 11, day, 18),
    endedAt,
    note: '',
    calories: null,
  }) satisfies Workout

const set = (workoutId: string, exerciseId: string, setNo: number, weightKg: number, reps = 8) =>
  ({
    id: `${workoutId}-${exerciseId}-${setNo}`,
    workoutId,
    exerciseId,
    setNo,
    reps,
    weightKg,
    doneAt: new Date(),
  }) satisfies LiftSet

const routine: Routine = {
  id: 'r1',
  personId: 'p1',
  name: 'PPL',
  goal: 'strength',
  daysPerWeek: 3,
  startedOn: '2026-11-02',
  madeBy: 'manual',
  summary: '',
  isActive: true,
  days: [
    {
      id: 'd1',
      name: 'Push day',
      exercises: [
        {
          id: 'x1',
          exerciseId: 'bench',
          sets: 3,
          repsLow: 6,
          repsHigh: 8,
          targetKg: 55,
          restSeconds: 150,
          note: '',
        },
      ],
    },
  ],
}

const workouts = [workout('old', 1), workout('last', 8), workout('today', 12, null)]
const sets = [
  set('old', 'bench', 1, 55),
  ...[1, 2, 3].map((n) => set('last', 'bench', n, 60)),
  set('today', 'bench', 1, 62.5),
  set('today', 'curl', 1, 12, 10),
]

describe('sessionExercises', () => {
  it('lists the planned lifts, then extras, with today and last time', () => {
    const [bench, curl] = sessionExercises(workouts[2] as Workout, routine, sets, workouts)
    expect(bench?.plan?.id).toBe('x1')
    expect(bench?.done.map((s) => s.weightKg)).toEqual([62.5])
    expect(lastTimeText(bench?.last ?? [])).toBe('Last time 60 kg × 8, 8, 8.')
    expect(curl).toMatchObject({ exerciseId: 'curl', plan: null, last: [] })
  })

  it('suggests a step up after every planned set hit the top of the range', () => {
    const [bench] = sessionExercises(workouts[2] as Workout, routine, sets, workouts)
    expect(bench && suggestionFor(bench, 2.5)).toEqual({ weightKg: 62.5, reason: 'up' })
  })
})

describe('around an injury', () => {
  it('does not suggest a step up', () => {
    const [bench] = sessionExercises(workouts[2] as Workout, routine, sets, workouts)
    expect(bench && suggestionFor(bench, 2.5, true)).toEqual({ weightKg: 60, reason: 'injury' })
  })
})

describe('topSetHistory', () => {
  it('gives the top set per workout, oldest first', () => {
    expect(topSetHistory('bench', sets, workouts).map((p) => p.weightKg)).toEqual([55, 60, 62.5])
  })
})

describe('lastCardioActivity', () => {
  it('is the activity of the newest cardio workout, or null with none', () => {
    const entry = (workoutId: string, activity: 'run' | 'dance') => ({
      id: `${workoutId}-entry`,
      workoutId,
      activity,
      durationSeconds: 1800,
      distanceMeters: null,
      avgHeartRate: null,
    })
    const entries = [entry('last', 'dance'), entry('old', 'run')]
    expect(lastCardioActivity(entries, workouts)).toBe('dance')
    expect(lastCardioActivity([], workouts)).toBeNull()
  })
})
