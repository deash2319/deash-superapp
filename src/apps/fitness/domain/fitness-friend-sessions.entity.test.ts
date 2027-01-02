import { describe, expect, it } from 'vitest'
import { exerciseFromLibrary } from './fitness-exercise.entity'
import { sessionsOn, shareableTitle } from './fitness-friend-sessions.entity'
import type { CardioEntry, LiftSet, Workout } from './fitness-workout.entity'

const workout = (change: Partial<Workout> = {}): Workout => ({
  id: 'w1',
  personId: 'p1',
  kind: 'lift',
  name: 'Push day',
  routineDayId: null,
  startedAt: new Date('2027-01-02T10:00:00Z'),
  endedAt: new Date('2027-01-02T10:50:00Z'),
  note: 'left shoulder felt off',
  calories: { kcal: 300, source: 'formula' },
  ...change,
})
const set = (exerciseId: string): LiftSet => ({
  id: `s-${exerciseId}`,
  workoutId: 'w1',
  exerciseId,
  setNo: 1,
  reps: 8,
  weightKg: 60,
  doneAt: new Date('2027-01-02T10:10:00Z'),
})
const entry = (change: Partial<CardioEntry> = {}): CardioEntry => ({
  id: 'c1',
  workoutId: 'w1',
  activity: 'run',
  durationSeconds: 1810,
  distanceMeters: 4712,
  avgHeartRate: 150,
  ...change,
})
const exercises = [
  exerciseFromLibrary('bench_press', 'bench'),
  exerciseFromLibrary('triceps_pushdown', 'push'),
]
const utcDay = (date: Date) => date.toISOString().slice(0, 10)
const on = (workouts: Workout[], cardio: CardioEntry[] = [], sets: LiftSet[] = []) =>
  sessionsOn({ workouts, cardio, sets, exercises }, '2027-01-02', utcDay)

describe('sessionsOn', () => {
  it('shows a gym session with the muscles it mainly worked', () => {
    expect(on([workout()], [], [set('bench'), set('push'), set('gone')])).toEqual([
      { type: 'gym', title: 'Push day', minutes: 50, km: null, muscles: ['chest', 'arms'] },
    ])
  })

  it('never carries weights, calories or notes', () => {
    const text = JSON.stringify(on([workout()], [], [set('bench')]))
    expect(text).not.toMatch(/60|300|shoulder felt/)
  })

  it('shows cardio by its activity, not by what the workout was called', () => {
    expect(on([workout({ kind: 'cardio', name: 'Easy on the knee' })], [entry()])).toEqual([
      { type: 'run', title: 'Run', minutes: 30, km: 4.71, muscles: [] },
    ])
  })

  it.each([
    ['cycle', null, 'ride'],
    ['basketball', null, 'sport'],
    ['dance', 'class', 'class'],
    ['dance', 'cypher', 'other'],
    ['row', null, 'other'],
  ] as const)('sends %s %s as %s', (activity, danceStyle, type) => {
    const cardio = entry({ activity, danceStyle, distanceMeters: null })
    expect(on([workout({ kind: 'cardio', name: '' })], [cardio])[0]).toMatchObject({
      type,
      km: null,
    })
  })

  it('uses the name given to something else', () => {
    const other = entry({ activity: 'other', distanceMeters: null })
    expect(on([workout({ kind: 'cardio', name: 'Climbing' })], [other])[0]?.title).toBe('Climbing')
    expect(on([workout({ kind: 'cardio', name: 'Knee rehab' })], [other])[0]?.title).toBe('Other')
  })

  it('leaves out other days and a workout still going, and starts with the first', () => {
    const early = workout({ id: 'w0', name: 'Early', startedAt: new Date('2027-01-02T01:00:00Z') })
    const yesterday = workout({ startedAt: new Date('2027-01-01T23:00:00Z') })
    const open = workout({ endedAt: null })
    expect(on([workout(), early, yesterday, open]).map(({ title }) => title)).toEqual([
      'Early',
      'Push day',
    ])
  })

  it('still shows a cardio workout that lost its details', () => {
    expect(on([workout({ kind: 'cardio' })])[0]).toMatchObject({ type: 'other', title: 'Cardio' })
  })
})

it.each([
  ['Push day', 'Push day'],
  ['Chest and shoulders', 'Chest and shoulders'],
  ['Knee-friendly legs', 'Gym'],
  ['Shoulder rehab', 'Gym'],
  ['Legs, easy on hips', 'Gym'],
  ['Safe push', 'Gym'],
  ['  ', 'Gym'],
])('titles "%s" as "%s"', (name, title) => {
  expect(shareableTitle(name, 'Gym')).toBe(title)
})
