import { describe, expect, it } from 'vitest'
import { createMockFitnessContainer } from './fitness.container'

const NOW = new Date(2026, 11, 12, 18, 30)

describe('createMockFitnessContainer', () => {
  it('starts from the sample training', async () => {
    const overview = await createMockFitnessContainer('sample', NOW).getOverview()
    expect(overview.routine?.name).toBe('Push, pull, legs')
    expect(overview.workouts.some((w) => w.endedAt === null)).toBe(true)
  })

  it('can start from nothing', async () => {
    const app = createMockFitnessContainer('empty', NOW)
    expect((await app.getOverview()).workouts).toEqual([])
    expect((await app.addExercise({ libraryKey: 'squat' })).ok).toBe(true)
  })
})
