import { describe, expect, it, vi } from 'vitest'
import {
  createMockFitnessContainer,
  unavailableCoach,
  type FitnessCoach,
} from './fitness.container'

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

describe('the coach in the container', () => {
  it('says the coach is unavailable when none is given', async () => {
    const app = createMockFitnessContainer('sample', NOW)
    expect(await app.getFormTips('ex-bench_press')).toEqual({
      ok: false,
      error: 'coach-unavailable',
    })
    expect(await unavailableCoach.draftRoutine({} as never)).toEqual({
      ok: false,
      error: 'coach-unavailable',
    })
    expect(await unavailableCoach.estimateCalories({} as never)).toEqual({
      ok: false,
      error: 'coach-unavailable',
    })
  })

  it('uses the coach it is given, with the sample shoulder injury but not its note', async () => {
    const coach: FitnessCoach = {
      draftRoutine: vi.fn(),
      planToday: vi.fn(),
      formTips: vi.fn(async () => ({
        ok: true as const,
        value: { cues: ['Tuck the elbows'], mistakes: [], injuryNotes: [] },
      })),
      estimateCalories: vi.fn(),
    }
    const app = createMockFitnessContainer('sample', NOW, coach)
    expect((await app.getFormTips('ex-bench_press')).ok).toBe(true)
    const ask = vi.mocked(coach.formTips).mock.calls[0]?.[0]
    expect(ask?.injuries).toEqual([{ area: 'shoulder', side: 'left', level: 'careful' }])
    expect(JSON.stringify(ask)).not.toContain('Twinges')
  })
})
