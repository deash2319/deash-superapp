import { describe, expect, it } from 'vitest'
import { exerciseFromLibrary } from '../domain/fitness-exercise.entity'
import type { Routine } from '../domain/fitness-routine.entity'
import { createMemoryFitnessRepositories } from './fitness-rows.memory-repository'
import { startToday } from './fitness-start-today.use-case'

const plan = (over: Partial<Routine> = {}): Routine => ({
  id: 'today',
  personId: 'p1',
  name: 'Push',
  goal: 'strength',
  daysPerWeek: 1,
  startedOn: '2026-12-30',
  madeBy: 'ai',
  summary: '',
  isActive: false,
  days: [
    {
      id: 'day',
      name: 'Push',
      exercises: [
        {
          id: 'e1',
          exerciseId: 'new-dip',
          sets: 3,
          repsLow: 5,
          repsHigh: 8,
          targetKg: null,
          restSeconds: 120,
          note: '',
        },
      ],
    },
  ],
  ...over,
})
const NEW_LIFTS = [{ id: 'new-dip', libraryKey: 'dip' }]

const setup = () => {
  const repos = createMemoryFitnessRepositories({
    exercises: [exerciseFromLibrary('squat', 'squat')],
    routines: [plan({ id: 'week', isActive: true, days: [] })],
  })
  const run = startToday({
    ...repos,
    personId: 'p1',
    newId: () => 'w1',
    now: () => new Date(2026, 11, 30, 18),
  })
  return { repos, run }
}

describe('startToday', () => {
  it('starts the workout, adds its new lifts and leaves the weekly plan active', async () => {
    const { repos, run } = setup()
    expect(await run(plan({ isActive: true }), NEW_LIFTS)).toMatchObject({
      ok: true,
      value: { id: 'w1', name: 'Push', routineDayId: 'day', endedAt: null },
    })
    expect((await repos.exercises.list()).map((one) => one.name)).toContain('Dip')
    const active = (await repos.routines.list()).filter((routine) => routine.isActive)
    expect(active.map((routine) => routine.id)).toEqual(['week'])
    expect((await repos.routines.findById('today'))?.isActive).toBe(false)
  })

  it('saves nothing when a workout is already open', async () => {
    const { repos, run } = setup()
    await run(plan(), NEW_LIFTS)
    const again = { ...plan({ id: 'other' }) }
    expect(await run(again, NEW_LIFTS)).toEqual({ ok: false, error: 'workout-open' })
    expect(await repos.routines.findById('other')).toBeNull()
  })

  it('refuses another person’s plan, more than one day, and lifts nobody knows', async () => {
    const { repos, run } = setup()
    const [day] = plan().days
    expect(await run(plan({ personId: 'p2' }), NEW_LIFTS)).toEqual({
      ok: false,
      error: 'not-found',
    })
    const refused = { ok: false, error: 'invalid-input' }
    expect(await run(plan({ days: day ? [day, day] : [] }), NEW_LIFTS)).toEqual(refused)
    expect(await run(plan({ days: [{ id: 'd', name: 'Empty', exercises: [] }] }))).toEqual(refused)
    expect(await run(plan(), [])).toEqual(refused)
    // An id already taken by the weekly plan would replace it.
    expect(await run(plan({ id: 'week' }), NEW_LIFTS)).toEqual(refused)
    expect(await repos.workouts.list()).toEqual([])
  })
})
