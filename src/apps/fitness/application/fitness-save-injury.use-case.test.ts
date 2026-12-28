import { describe, expect, it } from 'vitest'
import { createMemoryFitnessRepositories } from './fitness-rows.memory-repository'
import { saveInjury } from './fitness-save-injury.use-case'

const draft = {
  area: 'shoulder',
  side: 'left',
  level: 'careful',
  note: 'Twinges on wide grip',
  startedOn: '2026-11-20',
  healedOn: null,
} as const

const setup = () => {
  const repos = createMemoryFitnessRepositories()
  const deps = { ...repos, newId: () => 'i1', now: () => new Date() }
  return {
    mine: saveInjury({ ...deps, personId: 'p1' }),
    theirs: saveInjury({ ...deps, personId: 'p2' }),
  }
}

describe('saveInjury', () => {
  it('records an injury, then marks it healed', async () => {
    const { mine } = setup()
    await mine({ id: null, draft })
    const healed = await mine({ id: 'i1', draft: { ...draft, healedOn: '2026-12-10' } })
    expect(healed).toEqual({
      ok: true,
      value: { id: 'i1', personId: 'p1', ...draft, healedOn: '2026-12-10' },
    })
  })

  it("refuses to change someone else's injury", async () => {
    const { mine, theirs } = setup()
    await mine({ id: null, draft })
    expect(await theirs({ id: 'i1', draft })).toEqual({ ok: false, error: 'not-found' })
  })

  it('refuses a healed date before the start', async () => {
    const result = await setup().mine({ id: null, draft: { ...draft, healedOn: '2026-11-01' } })
    expect(result).toEqual({ ok: false, error: 'invalid-input' })
  })
})
