import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as actions from './fitness.actions'
import { liveFitness } from './fitness.client'

vi.mock('./fitness.actions', () => {
  const answer = vi.fn(async () => ({ ok: true, value: 'done' }))
  return {
    getOverviewAction: vi.fn(),
    startWorkoutAction: answer,
    logSetAction: answer,
    deleteSetAction: answer,
    finishWorkoutAction: answer,
    logCardioAction: answer,
    setCaloriesAction: answer,
    deleteWorkoutAction: answer,
    restoreWorkoutAction: answer,
    reviseLiftingAction: answer,
    reviseCardioAction: answer,
    addExerciseAction: answer,
    saveRepMaxAction: answer,
    deleteRepMaxAction: answer,
    saveInjuryAction: answer,
    deleteInjuryAction: answer,
    logBodyWeightAction: answer,
    draftRoutineAction: answer,
    draftTodayAction: answer,
    startTodayAction: answer,
    saveRoutineAction: answer,
    getFormTipsAction: answer,
    estimateCaloriesAction: answer,
  }
})

beforeEach(() => vi.clearAllMocks())

describe('liveFitness', () => {
  it('reads the overview through its server action', async () => {
    vi.mocked(actions.getOverviewAction).mockResolvedValue({ ok: true, value: 'data' } as never)
    expect(await liveFitness.getOverview()).toBe('data')
  })

  it('throws when the overview cannot be read, so the screen can offer a retry', async () => {
    vi.mocked(actions.getOverviewAction).mockResolvedValue({ ok: false, error: 'signed-out' })
    await expect(liveFitness.getOverview()).rejects.toThrow('signed-out')
  })

  it('sends each change to its server action and hands back the answer', async () => {
    const weight = { measuredOn: '2026-12-14', weightKg: 72 }
    expect(await liveFitness.logBodyWeight(weight)).toEqual({ ok: true, value: 'done' })
    expect(actions.logBodyWeightAction).toHaveBeenCalledWith(weight)

    await liveFitness.deleteSet('set-1')
    expect(actions.deleteSetAction).toHaveBeenCalledWith('set-1')

    await liveFitness.getFormTips('ex-1')
    expect(actions.getFormTipsAction).toHaveBeenCalledWith('ex-1')

    const calls = [
      liveFitness.startWorkout({ name: 'Legs', routineDayId: null }),
      liveFitness.logSet({ workoutId: 'w', exerciseId: 'e', reps: 5, weightKg: 80 }),
      liveFitness.finishWorkout('w'),
      liveFitness.logCardio({} as never),
      liveFitness.setCalories({ workoutId: 'w', calories: null }),
      liveFitness.deleteWorkout('w'),
      liveFitness.restoreWorkout({} as never),
      liveFitness.reviseLifting({} as never),
      liveFitness.reviseCardio({} as never),
      liveFitness.addExercise({ libraryKey: 'squat' }),
      liveFitness.saveRepMax({} as never),
      liveFitness.deleteRepMax('m'),
      liveFitness.saveInjury({} as never),
      liveFitness.deleteInjury('i'),
      liveFitness.draftRoutine({} as never),
      liveFitness.draftToday({} as never),
      liveFitness.startToday({} as never, []),
      liveFitness.saveRoutine({} as never),
      liveFitness.estimateCalories('w'),
    ]
    expect(await Promise.all(calls)).toHaveLength(19)
    expect(actions.estimateCaloriesAction).toHaveBeenCalledWith('w')
  })
})
