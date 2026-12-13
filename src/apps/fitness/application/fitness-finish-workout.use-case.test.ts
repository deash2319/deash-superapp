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

const run = (bodyWeights: BodyWeight[]) => {
  const repos = createMemoryFitnessRepositories({ workouts: [open], bodyWeights })
  return finishWorkout({ ...repos, personId: 'p1', newId: () => 'x', now: () => NOW })('w1')
}

describe('finishWorkout', () => {
  it('ends the workout with calories from its length and body weight', async () => {
    expect(await run([weight])).toEqual({
      ok: true,
      value: { ...open, endedAt: NOW, calories: { kcal: 350, source: 'formula' } },
    })
  })

  it('leaves calories empty with no body weight', async () => {
    expect(await run([])).toEqual({ ok: true, value: { ...open, endedAt: NOW, calories: null } })
  })
})
