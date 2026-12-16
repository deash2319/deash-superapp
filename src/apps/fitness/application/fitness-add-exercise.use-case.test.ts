import { describe, expect, it } from 'vitest'
import { addExercise } from './fitness-add-exercise.use-case'
import { createMemoryFitnessRepositories } from './fitness-rows.memory-repository'

const setup = () => {
  const repos = createMemoryFitnessRepositories()
  let n = 0
  return addExercise({ ...repos, personId: 'p1', newId: () => `e${++n}`, now: () => new Date() })
}

describe('addExercise', () => {
  it('adds a library lift once', async () => {
    const run = setup()
    const first = await run({ libraryKey: 'squat' })
    expect(first.ok && first.value).toMatchObject({ name: 'Back squat', libraryKey: 'squat' })
    expect(await run({ libraryKey: 'squat' })).toEqual({ ok: false, error: 'already-exists' })
  })

  it('adds a lift the person describes, with its type from the muscle group', async () => {
    const run = setup()
    const draft = {
      name: 'Cable fly',
      muscleGroup: 'chest',
      equipment: 'cable',
      loadedAreas: ['shoulder'],
      stepKg: 2.5,
    } as const
    const added = await run({ draft: { ...draft, loadedAreas: [...draft.loadedAreas] } })
    expect(added).toMatchObject({
      ok: true,
      value: { muscleGroup: 'chest', equipment: 'cable', category: 'push' },
    })
    const again = await run({ draft: { ...draft, name: 'CABLE FLY', loadedAreas: [] } })
    expect(again).toEqual({ ok: false, error: 'already-exists' })
  })

  it('takes the same name again with other equipment, as its own exercise', async () => {
    const run = setup()
    const draft = { name: 'Fly', muscleGroup: 'chest', loadedAreas: [], stepKg: 2 } as const
    expect((await run({ draft: { ...draft, equipment: 'cable', loadedAreas: [] } })).ok).toBe(true)
    expect((await run({ draft: { ...draft, equipment: 'dumbbell', loadedAreas: [] } })).ok).toBe(
      true,
    )
  })

  it('refuses an unknown library key', async () => {
    expect(await setup()({ libraryKey: 'toString' })).toEqual({ ok: false, error: 'invalid-input' })
  })
})
