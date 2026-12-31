import { describe, expect, it } from 'vitest'
import { exerciseFromLibrary } from './fitness-exercise.entity'
import { muscleWork } from './fitness-muscle-work.entity'
import type { LiftSet, Workout } from './fitness-workout.entity'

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
const sets = (workoutId: string, weightKg: number, count = 3): LiftSet[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `${workoutId}-${index}`,
    workoutId,
    exerciseId: 'bench',
    setNo: index + 1,
    reps: 8,
    weightKg,
    doneAt: new Date(2026, 11, 1, 18, index),
  }))
const bench = [exerciseFromLibrary('bench_press', 'bench')]
const chestOn = (day: string, workouts: Workout[], done: LiftSet[]) =>
  muscleWork({ workouts, sets: done, exercises: bench }, day).get('chest')

describe('muscleWork', () => {
  const steady = [workout('a', 10), workout('b', 20)]
  const same = [...sets('a', 60), ...sets('b', 60)]

  it('guesses likely sore after a heavier or new lift, for three days', () => {
    const up = [...sets('a', 60), ...sets('b', 62.5)]
    expect(chestOn('2026-12-21', steady, up)).toMatchObject({
      guess: 'likely',
      wentUp: true,
      sets: 3,
    })
    expect(chestOn('2026-12-24', steady, up)?.guess).toBe('normal')
    expect(chestOn('2026-12-11', steady, same)?.guess).toBe('likely')
  })

  it('guesses maybe after the same again, and likely after many sets', () => {
    expect(chestOn('2026-12-21', steady, same)?.guess).toBe('maybe')
    const many = [...sets('a', 60, 6), ...sets('b', 60, 6)]
    expect(chestOn('2026-12-21', steady, many)?.guess).toBe('likely')
  })

  it('says nothing on the day itself, and forgets after a week', () => {
    expect(chestOn('2026-12-20', steady, same)?.guess).toBe('normal')
    expect(chestOn('2026-12-27', steady, same)).toBeUndefined()
  })

  it('counts a helping muscle apart, and never beyond maybe', () => {
    const triceps = muscleWork(
      { workouts: steady, sets: [...sets('a', 60), ...sets('b', 70)], exercises: bench },
      '2026-12-21',
    ).get('triceps')
    expect(triceps).toMatchObject({ guess: 'maybe', sets: 0, wentUp: false })
  })
})
