import { describe, expect, it } from 'vitest'
import { logBodyWeight } from './fitness-log-body-weight.use-case'
import { createMemoryFitnessRepositories } from './fitness-rows.memory-repository'

describe('logBodyWeight', () => {
  it('logs a weigh-in, and a second one that day replaces it', async () => {
    const repos = createMemoryFitnessRepositories()
    let n = 0
    const run = logBodyWeight({
      ...repos,
      personId: 'p1',
      newId: () => `b${++n}`,
      now: () => new Date(),
    })
    await run({ measuredOn: '2026-12-12', weightKg: 72.4 })
    await run({ measuredOn: '2026-12-12', weightKg: 72.1 })
    expect(await repos.bodyWeights.list()).toEqual([
      { id: 'b1', personId: 'p1', measuredOn: '2026-12-12', weightKg: 72.1 },
    ])
  })

  it('refuses a weight outside 20 to 400 kg', async () => {
    const repos = createMemoryFitnessRepositories()
    const run = logBodyWeight({
      ...repos,
      personId: 'p1',
      newId: () => 'b1',
      now: () => new Date(),
    })
    expect(await run({ measuredOn: '2026-12-12', weightKg: 4 })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })
})
