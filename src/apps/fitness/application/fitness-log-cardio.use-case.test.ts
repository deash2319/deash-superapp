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
      intensity: 'moderate',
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
        calories: { kcal: 193, source: 'formula' },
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
      intensity: 'moderate',
      note: '',
    })
    expect(result).toEqual({ ok: false, error: 'invalid-input' })
  })

  const logWith = async (
    input: Partial<Parameters<ReturnType<typeof logCardio>>[0]>,
    weights: { measuredOn: string; weightKg: number }[] = [],
  ) => {
    const repos = createMemoryFitnessRepositories({
      bodyWeights: weights.map((weight, i) => ({ id: `b${i}`, personId: 'p1', ...weight })),
    })
    let n = 0
    const run = logCardio({ ...repos, personId: 'p1', newId: () => `id${++n}`, now: () => NOW })
    const result = await run({
      activity: 'hiit',
      durationSeconds: 1800,
      distanceMeters: null,
      avgHeartRate: null,
      intensity: 'moderate',
      note: '',
      ...input,
    })
    return { result, workout: (await repos.workouts.list())[0] }
  }

  it('logs a session from a past day, with the weight from around then', async () => {
    const endedAt = new Date(2026, 10, 2, 21)
    const { workout } = await logWith({ endedAt }, [
      { measuredOn: '2026-11-01', weightKg: 80 },
      { measuredOn: '2026-12-10', weightKg: 60 },
    ])
    expect(workout).toMatchObject({
      startedAt: new Date(2026, 10, 2, 20, 30),
      endedAt,
      // MET 7 less resting, 80 kg, half an hour.
      calories: { kcal: 240, source: 'formula' },
    })
  })

  it('refuses a session still to come, but not a phone a minute ahead', async () => {
    const later = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000)
    expect((await logWith({ endedAt: later(60) })).result).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect((await logWith({ endedAt: later(1) })).workout?.endedAt).toEqual(NOW)
  })

  it('names a dance session by its type and keeps how much of it was dancing', async () => {
    const { result, workout } = await logWith({
      activity: 'dance',
      danceStyle: 'cypher',
      activePercent: 30,
    })
    expect(workout?.name).toBe('Dance: cypher')
    expect(result).toMatchObject({
      ok: true,
      value: { intensity: 'moderate', danceStyle: 'cypher', activePercent: 30 },
    })
  })
})
