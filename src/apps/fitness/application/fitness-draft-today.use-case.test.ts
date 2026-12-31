import { describe, expect, it, vi } from 'vitest'
import type { RoutineDraft } from '../domain/fitness-coach.entity'
import { exerciseFromLibrary } from '../domain/fitness-exercise.entity'
import type { Injury } from '../domain/fitness-injury.entity'
import type { Workout } from '../domain/fitness-workout.entity'
import { draftToday } from './fitness-draft-today.use-case'
import { createMemoryFitnessRepositories } from './fitness-rows.memory-repository'
import type { FitnessCoach } from './fitness.ports'

const NOW = new Date(2026, 11, 30, 18)
const REQUEST = { focus: 'push' as const, minutes: 45, note: '' }

const planned = (exerciseKey: string, repsLow = 5, repsHigh = 8) => ({
  exerciseKey,
  sets: 3,
  repsLow,
  repsHigh,
  percentOfMax: 80,
  restSeconds: 120,
  note: '',
})
const draftOf = (...exercises: RoutineDraft['days'][number]['exercises']): RoutineDraft => ({
  name: 'Push',
  summary: 'Your legs worked yesterday.',
  days: [{ name: 'Push', exercises }],
})

const workout = (id: string, personId: string): Workout => ({
  id,
  personId,
  kind: 'lift',
  name: 'Lift',
  routineDayId: null,
  startedAt: new Date(2026, 11, 28, 18),
  endedAt: new Date(2026, 11, 28, 19),
  note: '',
  calories: null,
})

const setup = (value: RoutineDraft, injuries: Injury[] = []) => {
  const set = (workoutId: string, setNo: number, weightKg: number) => ({
    id: `${workoutId}-${setNo}`,
    workoutId,
    exerciseId: 'bench',
    setNo,
    reps: 8,
    weightKg,
    doneAt: new Date(2026, 11, 28, 18, setNo),
  })
  const repos = createMemoryFitnessRepositories({
    exercises: [exerciseFromLibrary('bench_press', 'bench')],
    workouts: [workout('w1', 'p1'), workout('w2', 'p2')],
    liftSets: [set('w1', 1, 60), set('w1', 2, 60), set('w1', 3, 60), set('w2', 1, 100)],
    injuries,
  })
  const planToday = vi.fn<FitnessCoach['planToday']>(async () => ({ ok: true, value }))
  let n = 0
  const run = draftToday({
    ...repos,
    coach: { draftRoutine: vi.fn(), planToday, formTips: vi.fn(), estimateCalories: vi.fn() },
    personId: 'p1',
    newId: () => `id${++n}`,
    now: () => NOW,
  })
  return { run, planToday, repos }
}

const careful: Injury = {
  id: 'i1',
  personId: 'p1',
  area: 'shoulder',
  side: 'left',
  level: 'careful',
  note: '',
  startedOn: '2026-12-01',
  healedOn: null,
}

describe('draftToday', () => {
  it('sends my own recent training and lifts, and saves nothing', async () => {
    const { run, planToday, repos } = setup(draftOf(planned('bench_press')))
    const result = await run(REQUEST)
    const ask = planToday.mock.calls[0]?.[0]
    expect(ask?.request).toEqual(REQUEST)
    expect(ask?.recent).toMatchObject([{ daysAgo: 2, lifts: [{ sets: 3, topKg: 60 }] }])
    expect(result).toMatchObject({
      ok: true,
      value: { routine: { name: 'Push', daysPerWeek: 1, isActive: false, madeBy: 'ai' } },
    })
    expect(await repos.routines.list()).toEqual([])
  })

  it('plans a lift done before from last time, as its card does, not from the coach', async () => {
    const { run } = setup(draftOf(planned('bench_press'), planned('dip')))
    const result = await run(REQUEST)
    if (!result.ok) throw new Error(result.error)
    // Three sets of 8 at 60 were done, so a step up is earned.
    expect(result.value.routine.days[0]?.exercises.map((one) => one.targetKg)).toEqual([62.5, null])
    expect(result.value.newLifts.map((lift) => lift.name)).toEqual(['Dip'])
  })

  it('never goes up on a careful lift, and says so', async () => {
    const { run } = setup(draftOf(planned('bench_press')), [careful])
    const result = await run(REQUEST)
    if (!result.ok) throw new Error(result.error)
    expect(result.value.routine.days[0]?.exercises[0]).toMatchObject({
      targetKg: 60,
      note: 'No heavier than this: your shoulder is marked careful.',
    })
  })

  it('keeps the weight of a lift whose muscle is too sore, and can keep feelings back', async () => {
    const { run, planToday, repos } = setup(draftOf(planned('bench_press')))
    await repos.bodyEntries.save({
      id: 'e1',
      personId: 'p1',
      feltOn: '2026-12-30',
      marks: [{ part: 'chest', side: 'both', feeling: 'too_sore' }],
    })
    const result = await run(REQUEST)
    if (!result.ok) throw new Error(result.error)
    expect(result.value.routine.days[0]?.exercises[0]?.targetKg).toBe(60)
    expect(planToday.mock.calls[0]?.[0].body.feelings?.marks).toHaveLength(1)
    await run({ ...REQUEST, sendFeelings: false })
    expect(planToday.mock.calls[1]?.[0].body.feelings).toBeNull()
    expect(planToday.mock.calls[1]?.[0].request).toEqual(REQUEST)
  })

  it('leaves out what an avoided area rules out, and fails when nothing is left', async () => {
    const { run } = setup(draftOf(planned('bench_press')), [{ ...careful, level: 'avoid' }])
    expect(await run(REQUEST)).toEqual({ ok: false, error: 'coach-failed' })
  })

  it('refuses a request that does not look right', async () => {
    const { run, planToday } = setup(draftOf(planned('bench_press')))
    expect(await run({ ...REQUEST, minutes: 5 })).toEqual({ ok: false, error: 'invalid-input' })
    expect(planToday).not.toHaveBeenCalled()
  })
})
