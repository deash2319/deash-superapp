import { describe, expect, it } from 'vitest'
import type { BodyWeight } from '../domain/fitness-body-weight.entity'
import type { Workout } from '../domain/fitness-workout.entity'
import { finishWorkout } from './fitness-finish-workout.use-case'
import { createMemoryFitnessRepositories } from './fitness-rows.memory-repository'

const NOW = new Date(2026, 11, 12, 19)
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
const weight: BodyWeight = { id: 'b1', personId: 'p1', measuredOn: '2026-12-10', weightKg: 70 }

const run = (bodyWeights: BodyWeight[], at?: Date, startedAt = open.startedAt) => {
  const repos = createMemoryFitnessRepositories({
    workouts: [{ ...open, startedAt }],
    bodyWeights,
  })
  return finishWorkout({ ...repos, personId: 'p1', newId: () => 'x', now: () => NOW })('w1', at)
}

describe('finishWorkout', () => {
  it('ends the workout with calories from its length and body weight', async () => {
    expect(await run([weight])).toEqual({
      ok: true,
      value: { ...open, endedAt: NOW, calories: { kcal: 175, source: 'formula' } },
    })
  })

  it('ends a forgotten workout when it really ended', async () => {
    const at = new Date(2026, 11, 12, 18, 30)
    expect(await run([weight], at)).toEqual({
      ok: true,
      value: { ...open, endedAt: at, calories: { kcal: 88, source: 'formula' } },
    })
  })

  it('takes a time still to come as now, and refuses one before the start', async () => {
    expect(await run([weight], new Date(2026, 11, 12, 20))).toMatchObject({
      ok: true,
      value: { endedAt: NOW },
    })
    expect(await run([weight], new Date(2026, 11, 12, 17))).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })

  it('can always be finished, however long it was left open', async () => {
    // Three days by formula is far over what the database takes for one workout.
    expect(await run([weight], undefined, new Date(2026, 11, 9, 18))).toMatchObject({
      ok: true,
      value: { calories: { kcal: 5000 } },
    })
  })

  it('leaves calories empty with no body weight', async () => {
    expect(await run([])).toEqual({ ok: true, value: { ...open, endedAt: NOW, calories: null } })
  })

  it('counts harder sets for more, also when only an earlier workout says how hard', async () => {
    const row = { exerciseId: 'bench', setNo: 1, reps: 8, weightKg: 60 }
    const repos = createMemoryFitnessRepositories({
      workouts: [open, { ...open, id: 'w0', endedAt: open.startedAt }],
      bodyWeights: [weight],
      liftSets: [
        { ...row, id: 'old', workoutId: 'w0', effort: 'hard', doneAt: new Date(2026, 11, 5) },
        { ...row, id: 'now', workoutId: 'w1', doneAt: new Date(2026, 11, 12, 18, 5) },
      ],
    })
    const finish = finishWorkout({ ...repos, personId: 'p1', newId: () => 'x', now: () => NOW })
    // MET 6 less resting, 70 kg, an hour.
    expect(await finish('w1')).toMatchObject({ ok: true, value: { calories: { kcal: 350 } } })
  })
})
