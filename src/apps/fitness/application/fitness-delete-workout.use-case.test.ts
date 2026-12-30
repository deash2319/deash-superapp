import { describe, expect, it } from 'vitest'
import { deleteWorkout } from './fitness-delete-workout.use-case'
import { createMemoryFitnessRepositories } from './fitness-rows.memory-repository'

describe('deleteWorkout', () => {
  it('deletes the workout and its sets', async () => {
    const repos = createMemoryFitnessRepositories({
      workouts: [
        {
          id: 'w1',
          personId: 'p1',
          kind: 'lift',
          name: 'Push day',
          routineDayId: null,
          startedAt: new Date(2026, 11, 12, 18),
          endedAt: null,
          note: '',
          calories: null,
        },
      ],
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
      ],
    })
    const result = await deleteWorkout({
      ...repos,
      personId: 'p1',
      newId: () => 'x',
      now: () => new Date(),
    })('w1')
    expect(result).toEqual({ ok: true, value: { workoutId: 'w1', setIds: ['s1'], entryIds: [] } })
    expect(await repos.workouts.list()).toEqual([])
    expect(await repos.liftSets.list()).toEqual([])
  })
})
