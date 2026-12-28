import { describe, expect, it } from 'vitest'
import { deleteInjury } from './fitness-delete-injury.use-case'
import { createMemoryFitnessRepositories } from './fitness-rows.memory-repository'

const run = (personId: string) => {
  const repos = createMemoryFitnessRepositories({
    injuries: [
      {
        id: 'i1',
        personId: 'p1',
        area: 'knee',
        side: 'left',
        level: 'avoid',
        note: '',
        startedOn: '2026-11-01',
        healedOn: null,
      },
    ],
  })
  return {
    repos,
    remove: deleteInjury({ ...repos, personId, newId: () => 'x', now: () => new Date() }),
  }
}

describe('deleteInjury', () => {
  it('removes an injury recorded by mistake', async () => {
    const { repos, remove } = run('p1')
    expect(await remove('i1')).toEqual({ ok: true, value: null })
    expect(await repos.injuries.list()).toEqual([])
  })

  it("leaves someone else's injury alone", async () => {
    expect(await run('p2').remove('i1')).toEqual({ ok: false, error: 'not-found' })
  })
})
