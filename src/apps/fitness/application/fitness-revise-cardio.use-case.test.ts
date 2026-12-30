import { describe, expect, it } from 'vitest'
import type { CardioInput, Workout } from '../domain/fitness-workout.entity'
import { reviseCardio } from './fitness-revise-cardio.use-case'
import { createMemoryFitnessRepositories } from './fitness-rows.memory-repository'

const NOW = new Date(2026, 11, 12, 20)
const endedAt = new Date(2026, 11, 12, 19)
const workout: Workout = {
  id: 'w1',
  personId: 'p1',
  kind: 'cardio',
  name: 'HIIT',
  routineDayId: null,
  startedAt: new Date(2026, 11, 12, 18, 30),
  endedAt,
  note: 'old',
  calories: { kcal: 999, source: 'formula' },
}
const same: CardioInput = {
  activity: 'hiit',
  durationSeconds: 1800,
  distanceMeters: null,
  avgHeartRate: null,
  intensity: 'moderate',
  note: 'old',
  endedAt,
}

const revise = async (change: Partial<CardioInput>, saved: Partial<Workout> = {}) => {
  const repos = createMemoryFitnessRepositories({
    workouts: [{ ...workout, ...saved }],
    cardioEntries: [
      {
        id: 'c1',
        workoutId: 'w1',
        activity: 'hiit',
        durationSeconds: 1800,
        distanceMeters: null,
        avgHeartRate: null,
        intensity: 'moderate',
      },
    ],
    bodyWeights: [{ id: 'b1', personId: 'p1', measuredOn: '2026-12-10', weightKg: 60 }],
  })
  const run = reviseCardio({ ...repos, personId: 'p1', newId: () => 'x', now: () => NOW })
  const result = await run({ workoutId: 'w1', cardio: { ...same, ...change } })
  return {
    result,
    entry: await repos.cardioEntries.findById('c1'),
    workout: await repos.workouts.findById('w1'),
  }
}

describe('reviseCardio', () => {
  it('turns one session into another, with its name, times and calories', async () => {
    const { entry, workout: saved } = await revise({
      activity: 'dance',
      durationSeconds: 3600,
      danceStyle: 'class',
      activePercent: 60,
    })
    expect(entry).toMatchObject({ id: 'c1', activity: 'dance', activePercent: 60 })
    expect(saved).toMatchObject({
      name: 'Dance: class',
      startedAt: new Date(2026, 11, 12, 18),
      endedAt,
      calories: { kcal: 216, source: 'formula' },
    })
  })

  it('clears what the new activity does not have', async () => {
    const { entry } = await revise({ activity: 'run', distanceMeters: 5000 })
    expect(entry).toMatchObject({ activity: 'run', distanceMeters: 5000 })
    expect(entry?.activePercent ?? null).toBeNull()
  })

  it('leaves the calories alone when only the note changes', async () => {
    const { workout: saved } = await revise({ note: 'new' })
    expect(saved).toMatchObject({ note: 'new', calories: { kcal: 999, source: 'formula' } })
  })

  it('never writes over a figure typed in', async () => {
    const calories = { kcal: 410, source: 'manual' as const }
    expect((await revise({ durationSeconds: 600 }, { calories })).workout?.calories).toEqual(
      calories,
    )
  })

  it('refuses what is not a finished session of yours', async () => {
    const error = async (change: Partial<CardioInput>, saved?: Partial<Workout>) => {
      const { result } = await revise(change, saved)
      return result.ok ? null : result.error
    }
    expect(await error({}, { personId: 'p2' })).toBe('not-found')
    expect(await error({}, { kind: 'lift' })).toBe('invalid-input')
    expect(await error({ endedAt: new Date(2026, 11, 13) })).toBe('invalid-input')
    expect(await error({ durationSeconds: 5 })).toBe('invalid-input')
  })
})
