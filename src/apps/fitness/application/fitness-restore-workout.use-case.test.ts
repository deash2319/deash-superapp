import { describe, expect, it } from 'vitest'
import type { Workout } from '../domain/fitness-workout.entity'
import { deleteWorkout } from './fitness-delete-workout.use-case'
import { restoreWorkout } from './fitness-restore-workout.use-case'
import { createMemoryFitnessRepositories } from './fitness-rows.memory-repository'

const workout = (id: string, rest: Partial<Workout> = {}): Workout => ({
  id,
  personId: 'p1',
  kind: 'lift',
  name: 'Push day',
  routineDayId: null,
  startedAt: new Date(2026, 11, 12, 18),
  endedAt: new Date(2026, 11, 12, 19),
  note: '',
  calories: null,
  ...rest,
})
const set = (id: string, workoutId = 'w1') => ({
  id,
  workoutId,
  exerciseId: 'e1',
  setNo: 1,
  reps: 8,
  weightKg: 60,
  doneAt: new Date(2026, 11, 12, 18, 10),
})

const setup = (seed: Workout[] = [workout('w1')]) => {
  const repos = createMemoryFitnessRepositories({
    workouts: seed,
    liftSets: [set('s1'), set('s2'), set('z', 'w2')],
  })
  const deps = { ...repos, personId: 'p1', newId: () => 'x', now: () => new Date() }
  return { repos, remove: deleteWorkout(deps), restore: restoreWorkout(deps) }
}

describe('restoreWorkout', () => {
  it('brings back a deleted workout with the sets that went with it, and no others', async () => {
    const { repos, remove, restore } = setup()
    await repos.liftSets.remove('s2')
    const deleted = await remove('w1')
    expect(deleted).toEqual({ ok: true, value: { workoutId: 'w1', setIds: ['s1'], entryIds: [] } })
    if (!deleted.ok) return
    expect((await restore(deleted.value)).ok).toBe(true)
    expect(await repos.workouts.findById('w1')).toEqual(workout('w1'))
    expect((await repos.liftSets.list()).map((row) => row.id)).toEqual(['s1', 'z'])
  })

  it('does not touch rows of another workout', async () => {
    const { repos, remove, restore } = setup()
    await remove('w1')
    await repos.liftSets.remove('z')
    await restore({ workoutId: 'w1', setIds: ['z'], entryIds: [] })
    expect(await repos.liftSets.findById('z')).toBeNull()
  })

  it("refuses someone else's workout, one never deleted, and one that was still open", async () => {
    const nothing = { ok: false, error: 'not-found' }
    const input = { workoutId: 'w1', setIds: [], entryIds: [] }
    expect(await setup().restore(input)).toEqual(nothing)
    for (const other of [{ personId: 'p2' }, { endedAt: null }]) {
      const { repos, restore } = setup([workout('w1', other)])
      await repos.workouts.remove('w1')
      expect(await restore(input)).toEqual(nothing)
    }
  })
})
