import { describe, expect, it } from 'vitest'
import { createMemoryFitnessRepositories } from './fitness-rows.memory-repository'
import { startWorkout } from './fitness-start-workout.use-case'

const NOW = new Date(2026, 11, 12, 18)

const setup = () => {
  const repos = createMemoryFitnessRepositories()
  let n = 0
  const deps = { ...repos, newId: () => `w${++n}`, now: () => NOW }
  return {
    repos,
    mine: startWorkout({ ...deps, personId: 'p1' }),
    theirs: startWorkout({ ...deps, personId: 'p2' }),
  }
}

describe('startWorkout', () => {
  it('starts an open lifting workout now', async () => {
    const result = await setup().mine({ name: 'Push day', routineDayId: 'd1' })
    expect(result).toEqual({
      ok: true,
      value: {
        id: 'w1',
        personId: 'p1',
        kind: 'lift',
        name: 'Push day',
        routineDayId: 'd1',
        startedAt: NOW,
        endedAt: null,
        note: '',
        calories: null,
      },
    })
  })

  it('allows one open workout per person', async () => {
    const { mine, theirs } = setup()
    await mine({ name: 'Push day', routineDayId: null })
    expect(await mine({ name: 'Again', routineDayId: null })).toEqual({
      ok: false,
      error: 'workout-open',
    })
    expect((await theirs({ name: 'Legs', routineDayId: null })).ok).toBe(true)
  })
})
