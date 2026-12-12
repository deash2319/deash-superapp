import { describe, expect, it } from 'vitest'
import { deleteRepMax } from './fitness-delete-rep-max.use-case'
import { createMemoryFitnessRepositories } from './fitness-rows.memory-repository'

const run = (personId: string) => {
  const repos = createMemoryFitnessRepositories({
    repMaxes: [
      { id: 'm1', personId: 'p1', exerciseId: 'e1', reps: 3, weightKg: 70, testedOn: '2026-12-01' },
    ],
  })
  return {
    repos,
    remove: deleteRepMax({ ...repos, personId, newId: () => 'x', now: () => new Date() }),
  }
}

describe('deleteRepMax', () => {
  it('removes a max', async () => {
    const { repos, remove } = run('p1')
    expect(await remove('m1')).toEqual({ ok: true, value: null })
    expect(await repos.repMaxes.list()).toEqual([])
  })

  it("leaves someone else's max alone", async () => {
    expect(await run('p2').remove('m1')).toEqual({ ok: false, error: 'not-found' })
  })
})
