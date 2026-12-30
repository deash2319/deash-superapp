import { describe, expect, it } from 'vitest'
import type { Workout } from '../domain/fitness-workout.entity'
import { getOverview } from './fitness-get-overview.use-case'
import { createMemoryFitnessRepositories } from './fitness-rows.memory-repository'

const workout = (id: string, personId: string, day: number): Workout => ({
  id,
  personId,
  kind: 'lift',
  name: 'Push day',
  routineDayId: null,
  startedAt: new Date(2026, 11, day, 18),
  endedAt: new Date(2026, 11, day, 19),
  note: '',
  calories: null,
})

describe('getOverview', () => {
  it("shows one person's workouts and their sets, newest first", async () => {
    const repos = createMemoryFitnessRepositories({
      workouts: [workout('w1', 'p1', 8), workout('w2', 'p1', 11), workout('w3', 'p2', 12)],
      liftSets: [
        {
          id: 's1',
          workoutId: 'w1',
          exerciseId: 'e1',
          setNo: 1,
          reps: 8,
          weightKg: 60,
          doneAt: new Date(),
        },
        {
          id: 's2',
          workoutId: 'w3',
          exerciseId: 'e1',
          setNo: 1,
          reps: 8,
          weightKg: 40,
          doneAt: new Date(),
        },
      ],
    })
    await repos.workouts.remove('w2')
    const overview = await getOverview({
      ...repos,
      personId: 'p1',
      newId: () => 'x',
      now: () => new Date(),
    })()
    expect(overview.workouts.map((w) => w.id)).toEqual(['w1'])
    expect(overview.liftSets.map((s) => s.id)).toEqual(['s1'])
  })

  it('gives the plan of the workout in progress, even when it is not the active routine', async () => {
    const routine = (id: string, isActive: boolean) => ({
      id,
      personId: 'p1',
      name: id,
      goal: 'strength' as const,
      daysPerWeek: 1,
      startedOn: '2026-12-01',
      madeBy: 'ai' as const,
      summary: '',
      isActive,
      days: [{ id: `${id}-day`, name: 'Day', exercises: [] }],
    })
    const open = { ...workout('w1', 'p1', 8), endedAt: null, routineDayId: 'today-day' }
    const read = (workouts: Workout[]) =>
      getOverview({
        ...createMemoryFitnessRepositories({
          workouts,
          routines: [routine('week', true), routine('today', false)],
        }),
        personId: 'p1',
        newId: () => 'x',
        now: () => new Date(),
      })()
    const during = await read([open])
    expect([during.routine?.id, during.openPlan?.id]).toEqual(['week', 'today'])
    expect((await read([{ ...open, endedAt: new Date() }])).openPlan).toBeNull()
  })
})
