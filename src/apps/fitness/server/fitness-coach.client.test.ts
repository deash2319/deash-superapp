import { describe, expect, it, vi } from 'vitest'
import { actionsCoach } from './fitness-coach.client'
import { draftRoutineAction, estimateCaloriesAction, formTipsAction } from './fitness-coach.actions'

vi.mock('./fitness-coach.actions', () => ({
  draftRoutineAction: vi.fn(async () => ({ ok: false, error: 'coach-busy' })),
  formTipsAction: vi.fn(async () => ({ ok: false, error: 'coach-busy' })),
  estimateCaloriesAction: vi.fn(async () => ({ ok: true, value: { kcal: 300, note: '' } })),
}))

describe('actionsCoach', () => {
  it('sends each ask to its server action and hands back the answer', async () => {
    const routine = { request: {}, lifts: [], injuries: [] } as never
    expect(await actionsCoach.draftRoutine(routine)).toEqual({ ok: false, error: 'coach-busy' })
    expect(draftRoutineAction).toHaveBeenCalledWith(routine)

    const tips = { exerciseName: 'Bench press', loadedAreas: [], injuries: [] }
    await actionsCoach.formTips(tips)
    expect(formTipsAction).toHaveBeenCalledWith(tips)

    const calories = { kind: 'lift' as const, minutes: 60, bodyWeightKg: 72, lifts: [], cardio: [] }
    expect(await actionsCoach.estimateCalories(calories)).toEqual({
      ok: true,
      value: { kcal: 300, note: '' },
    })
    expect(estimateCaloriesAction).toHaveBeenCalledWith(calories)
  })
})
