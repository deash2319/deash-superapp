import { describe, expect, it } from 'vitest'
import { createMemoryFitnessRepositories } from './fitness-rows.memory-repository'
import { setCalories } from './fitness-set-calories.use-case'

const setup = () => {
  const repos = createMemoryFitnessRepositories({
    workouts: [
      {
        id: 'w1',
        personId: 'p1',
        kind: 'lift',
        name: 'Push day',
        routineDayId: null,
        startedAt: new Date(2026, 11, 12, 18),
        endedAt: new Date(2026, 11, 12, 19),
        note: '',
        calories: { kcal: 350, source: 'formula' },
      },
    ],
  })
  return setCalories({ ...repos, personId: 'p1', newId: () => 'x', now: () => new Date() })
}

describe('setCalories', () => {
  it('replaces the figure and says where it came from', async () => {
    const result = await setup()({ workoutId: 'w1', calories: { kcal: 410, source: 'manual' } })
    expect(result.ok && result.value.calories).toEqual({ kcal: 410, source: 'manual' })
  })

  it('can clear the figure', async () => {
    const result = await setup()({ workoutId: 'w1', calories: null })
    expect(result.ok && result.value.calories).toBeNull()
  })

  it('refuses an impossible figure', async () => {
    const result = await setup()({ workoutId: 'w1', calories: { kcal: 9000, source: 'manual' } })
    expect(result).toEqual({ ok: false, error: 'invalid-input' })
  })

  it('needs the workout', async () => {
    const result = await setup()({ workoutId: 'gone', calories: null })
    expect(result).toEqual({ ok: false, error: 'not-found' })
  })
})
