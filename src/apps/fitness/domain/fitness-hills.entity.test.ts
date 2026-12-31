import { describe, expect, it } from 'vitest'
import { exerciseFromLibrary } from './fitness-exercise.entity'
import { changeText, hillSessions, hillWeeks, topText } from './fitness-hills.entity'
import type { CardioEntry, LiftSet, Workout } from './fitness-workout.entity'

const workout = (id: string, day: number, isDone = true): Workout => ({
  id,
  personId: 'p1',
  kind: 'lift',
  name: `Workout ${id}`,
  routineDayId: null,
  startedAt: new Date(2026, 11, day, 18),
  endedAt: isDone ? new Date(2026, 11, day, 19) : null,
  note: '',
  calories: { kcal: 300, source: 'formula' },
})
let minute = 0
const set = (workoutId: string, exerciseId: string, weightKg: number, reps = 8): LiftSet => ({
  id: `s${(minute += 1)}`,
  workoutId,
  exerciseId,
  setNo: minute,
  reps,
  weightKg,
  doneAt: new Date(2026, 11, 1, 10, minute),
})
const run: CardioEntry = {
  id: 'run',
  workoutId: 'c',
  activity: 'run',
  durationSeconds: 1500,
  distanceMeters: 5000,
  avgHeartRate: null,
}
const sessions = hillSessions({
  workouts: [workout('b', 21), workout('a', 14), workout('c', 22), workout('d', 23, false)],
  sets: [
    set('a', 'bench', 50),
    set('a', 'bench', 40),
    set('a', 'pull', 0, 6),
    // Logged out of push and pull order: the log's order is kept.
    set('b', 'pull', 0, 8),
    set('b', 'bench', 60),
    set('b', 'pull', 0, 7),
    set('d', 'bench', 90),
  ],
  cardio: [run, { ...run, id: 'run2' }],
  exercises: [exerciseFromLibrary('bench_press', 'bench'), exerciseFromLibrary('pull_up', 'pull')],
})

describe('hillSessions', () => {
  it('makes a hill for each exercise in the order done, with a peak for each set', () => {
    expect(sessions.map(({ workoutId }) => workoutId)).toEqual(['a', 'b', 'c'])
    expect(sessions[1]?.hills.map(({ name }) => name)).toEqual(['Pull-up', 'Bench press'])
    expect(sessions[1]?.hills[0]).toMatchObject({ peaks: [1, 0.875], unit: 'reps', tone: 'pull' })
  })

  it('measures a set against the best ever, open workouts included', () => {
    const [bench] = sessions[0]?.hills ?? []
    expect(bench).toMatchObject({ peaks: [50 / 90, 40 / 90], top: 50, unit: 'kg', before: null })
  })

  it('says what changed since the last time', () => {
    expect(sessions[1]?.hills[1]).toMatchObject({ before: { day: '2026-12-14', change: 10 } })
    expect(sessions[1]?.hills[0]).toMatchObject({ before: { change: 2 } })
  })

  it('gives every run its own hill', () => {
    expect(sessions[2]?.hills).toEqual([
      { kind: 'cardio', id: 'run', name: 'Run', minutes: 25 },
      { kind: 'cardio', id: 'run2', name: 'Run', minutes: 25 },
    ])
  })
})

it('splits a span into weeks from the first workout, with gaps but no empty end', () => {
  const later = { ...sessions[0]!, day: '2027-01-04' }
  const weeks = hillWeeks([...sessions, later], '2026-12-01', '2027-02-01')
  expect(weeks.map(({ monday, sessions: week }) => [monday, week.length])).toEqual([
    ['2026-12-14', 1],
    ['2026-12-21', 2],
    ['2026-12-28', 0],
    ['2027-01-04', 1],
  ])
  expect(hillWeeks(sessions, '2026-11-01', '2026-11-08')).toEqual([])
})

it('puts changes and tops in words', () => {
  expect(changeText({ change: 2.5 }, 'kg')).toBe('+2.5 kg')
  expect(changeText({ change: -1 }, 'reps')).toBe('−1 rep')
  expect(changeText({ change: 0 }, 's')).toBe('same')
  expect(topText({ top: 45, unit: 's' })).toBe('45 s')
  expect(topText({ top: 1, unit: 'reps' })).toBe('1 rep')
})
