import { describe, expect, it, vi } from 'vitest'
import type { FormTips } from '../domain/fitness-coach.entity'
import { exerciseFromLibrary } from '../domain/fitness-exercise.entity'
import type { Injury } from '../domain/fitness-injury.entity'
import { getFormTips } from './fitness-get-form-tips.use-case'
import { createMemoryFitnessRepositories } from './fitness-rows.memory-repository'
import type { FitnessCoach } from './fitness.ports'

const injury = (id: string, personId: string, area: Injury['area']): Injury => ({
  id,
  personId,
  area,
  side: 'left',
  level: 'careful',
  note: 'Twinges on wide grip',
  startedOn: '2026-11-01',
  healedOn: null,
})

const TIPS: FormTips = {
  cues: ['Shoulder blades back and down'],
  mistakes: ['Bouncing the bar'],
  injuryNotes: ['Use a closer grip'],
}

const setup = (reply: Awaited<ReturnType<FitnessCoach['formTips']>>) => {
  const repos = createMemoryFitnessRepositories({
    exercises: [exerciseFromLibrary('bench_press', 'bench')],
    injuries: [
      injury('i1', 'p1', 'shoulder'),
      injury('i2', 'p1', 'knee'),
      injury('i3', 'p2', 'wrist'),
    ],
  })
  const coach: FitnessCoach = {
    draftRoutine: vi.fn(),
    planToday: vi.fn(),
    formTips: vi.fn(async () => reply),
    estimateCalories: vi.fn(),
  }
  const run = getFormTips({
    ...repos,
    coach,
    personId: 'p1',
    newId: () => 'x',
    now: () => new Date(),
  })
  return { run, coach }
}

describe('getFormTips', () => {
  it('asks about the lift with only my injuries in the areas it loads', async () => {
    const { run, coach } = setup({ ok: true, value: TIPS })
    expect(await run('bench')).toEqual({ ok: true, value: TIPS })
    expect(vi.mocked(coach.formTips).mock.calls[0]?.[0]).toEqual({
      exerciseName: 'Bench press',
      loadedAreas: ['shoulder', 'elbow', 'wrist'],
      injuries: [{ area: 'shoulder', side: 'left', level: 'careful' }],
    })
  })

  it('says when the lift does not exist', async () => {
    expect(await setup({ ok: true, value: TIPS }).run('nope')).toEqual({
      ok: false,
      error: 'not-found',
    })
  })

  it('passes on coach errors and refuses a reply that breaks the rules', async () => {
    expect(await setup({ ok: false, error: 'coach-unavailable' }).run('bench')).toEqual({
      ok: false,
      error: 'coach-unavailable',
    })
    expect(await setup({ ok: true, value: { ...TIPS, cues: [] } }).run('bench')).toEqual({
      ok: false,
      error: 'coach-failed',
    })
  })
})
