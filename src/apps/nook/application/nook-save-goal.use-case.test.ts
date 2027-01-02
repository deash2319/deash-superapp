import { expect, it } from 'vitest'
import { id, THEM } from '../domain/nook-samples'
import { saveGoal } from './nook-save-goal.use-case'
import { createNookKit, newId } from './nook-test-kit'

it('keeps one goal a year for each person', async () => {
  const kit = createNookKit({ goals: [{ id: id(1), ownerId: THEM, year: 2027, books: 8 }] })
  await saveGoal(kit)({ year: 2027, books: 12 })
  await saveGoal(kit)({ year: 2027, books: 15 })
  expect(await kit.goals.list()).toMatchObject([{ books: 8 }, { id: newId(1), books: 15 }])
  expect(await saveGoal(kit)({ year: 2027, books: 0 })).toEqual({
    ok: false,
    error: 'invalid-input',
  })
})
