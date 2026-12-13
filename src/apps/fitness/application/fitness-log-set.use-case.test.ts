import { describe, expect, it } from 'vitest'
import { exerciseFromLibrary } from '../domain/fitness-exercise.entity'
import type { Workout } from '../domain/fitness-workout.entity'
import { logSet } from './fitness-log-set.use-case'
import { createMemoryFitnessRepositories } from './fitness-rows.memory-repository'

const NOW = new Date(2026, 11, 12, 18, 30)
const bench = exerciseFromLibrary('bench_press', 'e1')
const open: Workout = {
  id: 'w1',
  personId: 'p1',
  kind: 'lift',
  name: 'Push day',
  routineDayId: null,
  startedAt: new Date(2026, 11, 12, 18),
  endedAt: null,
  note: '',
  calories: null,
}

const setup = (workouts: Workout[] = [open]) => {
  const repos = createMemoryFitnessRepositories({ exercises: [bench], workouts })
  let n = 0
  const run = logSet({ ...repos, personId: 'p1', newId: () => `s${++n}`, now: () => NOW })
  return { repos, run }
}

describe('logSet', () => {
  it('numbers sets per exercise in the workout', async () => {
    const { repos, run } = setup()
    await run({ workoutId: 'w1', exerciseId: 'e1', reps: 8, weightKg: 60 })
    const second = await run({ workoutId: 'w1', exerciseId: 'e1', reps: 7, weightKg: 60 })
    expect(second).toEqual({
      ok: true,
      value: {
        id: 's2',
        workoutId: 'w1',
        exerciseId: 'e1',
        setNo: 2,
        reps: 7,
        weightKg: 60,
        doneAt: NOW,
      },
    })
    expect(await repos.liftSets.list()).toHaveLength(2)
  })

  it('needs the workout to be open', async () => {
    const { run } = setup([{ ...open, endedAt: NOW }])
    const result = await run({ workoutId: 'w1', exerciseId: 'e1', reps: 8, weightKg: 60 })
    expect(result).toEqual({ ok: false, error: 'no-open-workout' })
  })

  it("refuses someone else's workout", async () => {
    const { run } = setup([{ ...open, personId: 'p2' }])
    const result = await run({ workoutId: 'w1', exerciseId: 'e1', reps: 8, weightKg: 60 })
    expect(result).toEqual({ ok: false, error: 'not-found' })
  })

  it('refuses negative weights', async () => {
    const result = await setup().run({ workoutId: 'w1', exerciseId: 'e1', reps: 8, weightKg: -5 })
    expect(result).toEqual({ ok: false, error: 'invalid-input' })
  })
})
