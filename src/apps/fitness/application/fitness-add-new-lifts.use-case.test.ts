import { describe, expect, it } from 'vitest'
import { exerciseFromLibrary } from '../domain/fitness-exercise.entity'
import { addNewLifts } from './fitness-add-new-lifts.use-case'
import { createMemoryFitnessRepositories } from './fitness-rows.memory-repository'

const day = (...exerciseIds: string[]) => ({
  id: 'd1',
  name: 'Legs',
  exercises: exerciseIds.map((exerciseId) => ({
    id: `p-${exerciseId}`,
    exerciseId,
    sets: 3,
    repsLow: 5,
    repsHigh: 8,
    targetKg: null,
    restSeconds: 90,
    note: '',
  })),
})
const setup = () => {
  const repos = createMemoryFitnessRepositories({
    exercises: [exerciseFromLibrary('squat', 'squat')],
  })
  const deps = { ...repos, personId: 'p1', newId: () => 'x', now: () => new Date() }
  return { repos, add: addNewLifts(deps) }
}

describe('addNewLifts', () => {
  it('adds the library lifts a plan uses, and only those', async () => {
    const { repos, add } = setup()
    const days = await add(
      [day('squat', 'n1')],
      [
        { id: 'n1', libraryKey: 'leg_press' },
        { id: 'n2', libraryKey: 'deadlift' },
      ],
    )
    expect(days).toEqual([day('squat', 'n1')])
    expect((await repos.exercises.list()).map((e) => [e.id, e.libraryKey])).toEqual([
      ['squat', 'squat'],
      ['n1', 'leg_press'],
    ])
  })

  it('uses the one already there when it was added meanwhile', async () => {
    const { repos, add } = setup()
    const days = await add([day('n1')], [{ id: 'n1', libraryKey: 'squat' }])
    expect(days?.[0]?.exercises[0]?.exerciseId).toBe('squat')
    expect(await repos.exercises.list()).toHaveLength(1)
  })

  it('refuses a plan with a lift nobody knows, and adds nothing', async () => {
    const { repos, add } = setup()
    expect(await add([day('gone', 'n1')], [{ id: 'n1', libraryKey: 'leg_press' }])).toBeNull()
    expect(await add([day('n1')], [{ id: 'n1', libraryKey: 'made_up' }])).toBeNull()
    expect(await repos.exercises.list()).toHaveLength(1)
  })
})
