import { describe, expect, it, vi } from 'vitest'
import type { RoutineDraft } from '../domain/fitness-coach.entity'
import { exerciseFromLibrary } from '../domain/fitness-exercise.entity'
import type { RoutineRequest } from '../domain/fitness-routine.entity'
import { draftRoutine } from './fitness-draft-routine.use-case'
import { createMemoryFitnessRepositories } from './fitness-rows.memory-repository'
import type { FitnessCoach } from './fitness.ports'

const NOW = new Date(2026, 11, 12, 18)
const REQUEST: RoutineRequest = {
  goal: 'strength',
  daysPerWeek: 2,
  minutesPerSession: 60,
  note: '',
}

const planned = (exerciseKey: string) => ({
  exerciseKey,
  sets: 3,
  repsLow: 5,
  repsHigh: 8,
  percentOfMax: 80,
  restSeconds: 150,
  note: '',
})

const DRAFT: RoutineDraft = {
  name: 'Upper lower',
  summary: 'Two full days, heavy compounds first.',
  days: [
    { name: 'Upper', exercises: [planned('bench_press'), planned('overhead_press')] },
    { name: 'Lower', exercises: [planned('squat'), planned('made_up_lift')] },
  ],
}

const setup = (reply: Awaited<ReturnType<FitnessCoach['draftRoutine']>>) => {
  const repos = createMemoryFitnessRepositories({
    exercises: [
      exerciseFromLibrary('bench_press', 'bench'),
      exerciseFromLibrary('overhead_press', 'ohp'),
      exerciseFromLibrary('squat', 'squat'),
      { ...exerciseFromLibrary('dip', 'dip'), libraryKey: null, name: 'My dip' },
    ],
    repMaxes: [
      {
        id: 'm1',
        personId: 'p1',
        exerciseId: 'bench',
        reps: 3,
        weightKg: 75,
        testedOn: '2026-12-01',
      },
      {
        id: 'm2',
        personId: 'p2',
        exerciseId: 'squat',
        reps: 3,
        weightKg: 200,
        testedOn: '2026-12-01',
      },
    ],
    injuries: [
      {
        id: 'i1',
        personId: 'p1',
        area: 'knee',
        side: 'left',
        level: 'avoid',
        note: 'Private note that stays in the app',
        startedOn: '2026-11-01',
        healedOn: null,
      },
    ],
  })
  const coach: FitnessCoach = {
    draftRoutine: vi.fn(async () => reply),
    planToday: vi.fn(),
    formTips: vi.fn(),
    estimateCalories: vi.fn(),
  }
  let n = 0
  const run = draftRoutine({
    ...repos,
    coach,
    personId: 'p1',
    newId: () => `id${++n}`,
    now: () => NOW,
  })
  return { run, coach }
}

describe('draftRoutine', () => {
  it('offers my own lifts and the whole library, with my maxes and bare injuries', async () => {
    const { run, coach } = setup({ ok: true, value: DRAFT })
    await run(REQUEST)
    const ask = vi.mocked(coach.draftRoutine).mock.calls[0]?.[0]
    expect(ask?.request).toEqual(REQUEST)
    expect(ask?.lifts.slice(0, 4).map((lift) => [lift.exerciseKey, lift.known, lift.max])).toEqual([
      ['bench_press', true, { reps: 3, weightKg: 75 }],
      ['overhead_press', true, null],
      ['squat', true, null],
      ['own_1', true, null],
    ])
    expect(ask?.lifts).toContainEqual(
      expect.objectContaining({ exerciseKey: 'deadlift', known: false }),
    )
    expect(ask?.injuries).toEqual([{ area: 'knee', side: 'left', level: 'avoid' }])
    expect(JSON.stringify(ask)).not.toContain('Private note')
  })

  it('says which lifts are new to the list, so using the routine can add them', async () => {
    const day = { name: 'Upper', exercises: [planned('bench_press'), planned('lat_pulldown')] }
    const { run } = setup({ ok: true, value: { ...DRAFT, days: [day] } })
    const result = await run(REQUEST)
    if (!result.ok) throw new Error(result.error)
    const [lift] = result.value.newLifts
    expect(result.value.newLifts).toHaveLength(1)
    expect(lift).toMatchObject({ libraryKey: 'lat_pulldown', name: 'Lat pulldown' })
    expect(result.value.routine.days[0]?.exercises[1]?.exerciseId).toBe(lift?.id)
  })

  it('returns an unsaved preview with weights from my maxes and avoided lifts removed', async () => {
    const { run } = setup({ ok: true, value: DRAFT })
    const result = await run(REQUEST)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const { routine, removed } = result.value
    expect(routine).toMatchObject({
      personId: 'p1',
      name: 'Upper lower',
      goal: 'strength',
      daysPerWeek: 2,
      startedOn: '2026-12-12',
      madeBy: 'ai',
      isActive: false,
    })
    expect(routine.days.map((day) => day.name)).toEqual(['Upper'])
    expect(routine.days[0]?.exercises[0]).toMatchObject({ exerciseId: 'bench', targetKg: 65 })
    expect(removed.map((r) => r.exerciseKey)).toEqual(['squat', 'made_up_lift'])
  })

  it('passes on why the coach could not answer', async () => {
    const { run } = setup({ ok: false, error: 'coach-busy' })
    expect(await run(REQUEST)).toEqual({ ok: false, error: 'coach-busy' })
  })

  it('fails when the reply breaks the rules or leaves no day to do', async () => {
    const broken = { ...DRAFT, days: [] }
    expect(await setup({ ok: true, value: broken }).run(REQUEST)).toEqual({
      ok: false,
      error: 'coach-failed',
    })
    const onlyAvoided = { ...DRAFT, days: [{ name: 'Legs', exercises: [planned('squat')] }] }
    expect(await setup({ ok: true, value: onlyAvoided }).run(REQUEST)).toEqual({
      ok: false,
      error: 'coach-failed',
    })
  })

  it('refuses a request it was not built for, without asking the coach', async () => {
    const { run, coach } = setup({ ok: true, value: DRAFT })
    expect(await run({ ...REQUEST, daysPerWeek: 9 })).toEqual({ ok: false, error: 'invalid-input' })
    expect(coach.draftRoutine).not.toHaveBeenCalled()
  })

  it('works for a household with no exercises yet', async () => {
    const repos = createMemoryFitnessRepositories({})
    const coach = {
      draftRoutine: vi.fn(async () => ({ ok: true as const, value: DRAFT })),
      planToday: vi.fn(),
      formTips: vi.fn(),
      estimateCalories: vi.fn(),
    }
    let n = 0
    const run = draftRoutine({
      ...repos,
      coach,
      personId: 'p1',
      newId: () => `id${++n}`,
      now: () => NOW,
    })
    const result = await run(REQUEST)
    expect(result.ok && result.value.newLifts.map((lift) => lift.libraryKey)).toEqual([
      'bench_press',
      'overhead_press',
      'squat',
    ])
  })
})
