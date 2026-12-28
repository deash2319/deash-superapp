import { describe, expect, it } from 'vitest'
import { deleteSet } from './fitness-delete-set.use-case'
import { createMemoryFitnessRepositories } from './fitness-rows.memory-repository'

const setup = (personId: string) => {
  const repos = createMemoryFitnessRepositories({
    workouts: [
      {
        id: 'w1',
        personId: 'p1',
        kind: 'lift',
        name: 'Push day',
        routineDayId: null,
        startedAt: new Date(2026, 11, 12, 18),
        endedAt: null,
        note: '',
        calories: null,
      },
    ],
    liftSets: [
      {
        id: 's1',
        workoutId: 'w1',
        exerciseId: 'e1',
        setNo: 1,
        reps: 8,
        weightKg: 60,
        doneAt: new Date(),
      },
    ],
  })
  return { repos, run: deleteSet({ ...repos, personId, newId: () => 'x', now: () => new Date() }) }
}

describe('deleteSet', () => {
  it('takes back a set', async () => {
    const { repos, run } = setup('p1')
    expect(await run('s1')).toEqual({ ok: true, value: null })
    expect(await repos.liftSets.list()).toEqual([])
  })

  it("leaves someone else's set alone", async () => {
    const { repos, run } = setup('p2')
    expect(await run('s1')).toEqual({ ok: false, error: 'not-found' })
    expect(await repos.liftSets.list()).toHaveLength(1)
  })
})
