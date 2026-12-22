import { describe, expect, it } from 'vitest'
import type { LiftSet, Workout } from '../domain/fitness-workout.entity'
import { createMemoryFitnessRepositories } from './fitness-rows.memory-repository'
import { updateSet } from './fitness-update-set.use-case'

const workout: Workout = {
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
const set: LiftSet = {
  id: 's1',
  workoutId: 'w1',
  exerciseId: 'e1',
  setNo: 1,
  reps: 8,
  weightKg: 60,
  doneAt: new Date(2026, 11, 12, 18, 10),
}

const setup = (personId = 'p1') => {
  const repos = createMemoryFitnessRepositories({ workouts: [workout], liftSets: [set] })
  const run = updateSet({ ...repos, personId, newId: () => 'x', now: () => new Date() })
  return { repos, run }
}

describe('updateSet', () => {
  it('changes the weight and reps, and keeps the rest of the set', async () => {
    const { repos, run } = setup()
    expect(await run({ id: 's1', weightKg: 62.5, reps: 6 })).toEqual({
      ok: true,
      value: { ...set, weightKg: 62.5, reps: 6 },
    })
    expect(await repos.liftSets.findById('s1')).toMatchObject({ weightKg: 62.5, reps: 6 })
  })

  it('refuses numbers out of range', async () => {
    expect(await setup().run({ id: 's1', weightKg: -5, reps: 6 })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })

  it("refuses a set that is gone or in someone else's workout", async () => {
    expect(await setup().run({ id: 'gone', weightKg: 60, reps: 8 })).toEqual({
      ok: false,
      error: 'not-found',
    })
    expect(await setup('p2').run({ id: 's1', weightKg: 60, reps: 8 })).toEqual({
      ok: false,
      error: 'not-found',
    })
  })

  it('changes the seconds of a hold', async () => {
    const { repos, run } = setup()
    const result = await run({ id: 's1', weightKg: 0, reps: 0, durationSeconds: 50 })
    expect(result).toMatchObject({ ok: true, value: { durationSeconds: 50, reps: 0 } })
    expect(await repos.liftSets.findById('s1')).toMatchObject({ durationSeconds: 50 })
  })
})
