import { describe, expect, it } from 'vitest'
import { exerciseFromLibrary } from '../domain/fitness-exercise.entity'
import { createMemoryFitnessRepositories } from './fitness-rows.memory-repository'
import { saveRepMax } from './fitness-save-rep-max.use-case'

const draft = { exerciseId: 'e1', reps: 3, weightKg: 70, testedOn: '2026-12-01' }

const setup = () => {
  const repos = createMemoryFitnessRepositories({
    exercises: [exerciseFromLibrary('bench_press', 'e1')],
  })
  const deps = { ...repos, newId: () => 'm1', now: () => new Date() }
  return {
    mine: saveRepMax({ ...deps, personId: 'p1' }),
    theirs: saveRepMax({ ...deps, personId: 'p2' }),
  }
}

describe('saveRepMax', () => {
  it('records a max, then corrects it', async () => {
    const { mine } = setup()
    await mine({ id: null, draft })
    const fixed = await mine({ id: 'm1', draft: { ...draft, weightKg: 72.5 } })
    expect(fixed).toEqual({
      ok: true,
      value: { id: 'm1', personId: 'p1', ...draft, weightKg: 72.5 },
    })
  })

  it('needs a known exercise', async () => {
    const result = await setup().mine({ id: null, draft: { ...draft, exerciseId: 'nope' } })
    expect(result).toEqual({ ok: false, error: 'not-found' })
  })

  it('refuses more than 10 reps', async () => {
    const result = await setup().mine({ id: null, draft: { ...draft, reps: 12 } })
    expect(result).toEqual({ ok: false, error: 'invalid-input' })
  })

  it("refuses to change someone else's max", async () => {
    const { mine, theirs } = setup()
    await mine({ id: null, draft })
    expect(await theirs({ id: 'm1', draft })).toEqual({ ok: false, error: 'not-found' })
  })
})
