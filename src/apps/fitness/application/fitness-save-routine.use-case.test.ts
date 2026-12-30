import { describe, expect, it } from 'vitest'
import { exerciseFromLibrary } from '../domain/fitness-exercise.entity'
import type { Routine } from '../domain/fitness-routine.entity'
import { createMemoryFitnessRepositories } from './fitness-rows.memory-repository'
import { saveRoutine } from './fitness-save-routine.use-case'

const routine = (id: string, personId: string, isActive: boolean): Routine => ({
  id,
  personId,
  name: id,
  goal: 'strength',
  daysPerWeek: 3,
  startedOn: '2026-11-01',
  madeBy: 'manual',
  summary: '',
  isActive,
  days: [
    {
      id: `${id}-day`,
      name: 'Push',
      exercises: [
        {
          id: `${id}-ex`,
          exerciseId: 'bench',
          sets: 3,
          repsLow: 5,
          repsHigh: 8,
          targetKg: 60,
          restSeconds: 120,
          note: '',
        },
      ],
    },
  ],
})

const setup = () => {
  const repos = createMemoryFitnessRepositories({
    exercises: [exerciseFromLibrary('bench_press', 'bench')],
    routines: [routine('old', 'p1', true), routine('theirs', 'p2', true)],
  })
  const run = saveRoutine({ ...repos, personId: 'p1', newId: () => 'x', now: () => new Date() })
  return { run, repos }
}

describe('saveRoutine', () => {
  it('makes the new routine active and keeps the old one switched off', async () => {
    const { run, repos } = setup()
    const result = await run({ ...routine('new', 'p1', false), madeBy: 'ai' })
    expect(result.ok && result.value).toMatchObject({ id: 'new', isActive: true, madeBy: 'ai' })
    const all = await repos.routines.list()
    expect(all.map((r) => [r.id, r.isActive])).toEqual(
      expect.arrayContaining([
        ['old', false],
        ['theirs', true],
        ['new', true],
      ]),
    )
  })

  it('adds library lifts that were not on the list yet', async () => {
    const { run, repos } = setup()
    const plan = routine('new', 'p1', false)
    const day = plan.days[0]!
    const days = [{ ...day, exercises: [{ ...day.exercises[0]!, exerciseId: 'n1' }] }]
    const result = await run({ ...plan, days }, [{ id: 'n1', libraryKey: 'squat' }])
    expect(result.ok).toBe(true)
    expect((await repos.exercises.findById('n1'))?.name).toBe('Back squat')
  })

  it("refuses someone else's routine", async () => {
    expect(await setup().run(routine('x', 'p2', false))).toEqual({ ok: false, error: 'not-found' })
  })

  it('refuses a routine with an empty day or an unknown exercise', async () => {
    const { run } = setup()
    const empty = routine('e', 'p1', false)
    expect(await run({ ...empty, days: [] })).toEqual({ ok: false, error: 'invalid-input' })
    const unknown = routine('u', 'p1', false)
    const day = unknown.days[0]!
    const exercise = day.exercises[0]!
    expect(
      await run({
        ...unknown,
        days: [{ ...day, exercises: [{ ...exercise, exerciseId: 'nope' }] }],
      }),
    ).toEqual({ ok: false, error: 'invalid-input' })
  })
})
