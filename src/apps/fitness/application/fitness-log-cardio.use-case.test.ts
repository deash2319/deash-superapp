import { describe, expect, it } from 'vitest'
import { logCardio } from './fitness-log-cardio.use-case'
import { createMemoryFitnessRepositories } from './fitness-rows.memory-repository'

const NOW = new Date(2026, 11, 12, 7, 20)

describe('logCardio', () => {
  it('logs a finished run as its own workout with calories from its pace', async () => {
    const repos = createMemoryFitnessRepositories({
      bodyWeights: [{ id: 'b1', personId: 'p1', measuredOn: '2026-12-10', weightKg: 70 }],
    })
    let n = 0
    const run = logCardio({ ...repos, personId: 'p1', newId: () => `id${++n}`, now: () => NOW })
    const result = await run({
      activity: 'run',
      durationSeconds: 1210,
      distanceMeters: 3000,
      avgHeartRate: null,
      note: '',
    })
    expect(result.ok).toBe(true)
    expect(await repos.workouts.list()).toEqual([
      {
        id: 'id1',
        personId: 'p1',
        kind: 'cardio',
        name: 'Run',
        routineDayId: null,
        startedAt: new Date(NOW.getTime() - 1210 * 1000),
        endedAt: NOW,
        note: '',
        calories: { kcal: 216, source: 'formula' },
      },
    ])
  })

  it('refuses a session under a minute', async () => {
    const repos = createMemoryFitnessRepositories()
    const run = logCardio({ ...repos, personId: 'p1', newId: () => 'x', now: () => NOW })
    const result = await run({
      activity: 'walk',
      durationSeconds: 30,
      distanceMeters: null,
      avgHeartRate: null,
      note: '',
    })
    expect(result).toEqual({ ok: false, error: 'invalid-input' })
  })
})
