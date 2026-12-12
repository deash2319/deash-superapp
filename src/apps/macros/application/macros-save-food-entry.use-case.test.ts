import { describe, expect, it } from 'vitest'
import type { FoodEntryDraft } from '../domain/macros-food-entry.entity'
import { createMemoryFoodEntryRepository } from './macros-food-entry.memory-repository'
import { saveFoodEntry } from './macros-save-food-entry.use-case'

const draft: FoodEntryDraft = {
  eatenOn: '2026-12-12',
  eatenAt: new Date(2026, 11, 12, 12, 30),
  meal: 'lunch',
  name: 'Chicken rice',
  portion: 'regular',
  nutrition: { calories: 610, proteinG: 28, carbsG: 75, fatG: 21 },
  estimateSource: 'ai',
  aiConfidence: 'medium',
  note: null,
}

const setup = () => {
  const entries = createMemoryFoodEntryRepository()
  const run = saveFoodEntry({ entries, newId: () => 'e1', personId: 'p1' })
  return { entries, run }
}

describe('saveFoodEntry', () => {
  it('logs a food, then corrects it', async () => {
    const { entries, run } = setup()
    await run({ id: null, draft })
    await run({ id: 'e1', draft: { ...draft, portion: 'large', meal: 'dinner' } })
    const saved = await entries.listForPerson('p1', '2026-12-01')
    expect(saved).toHaveLength(1)
    expect(saved[0]).toMatchObject({ id: 'e1', personId: 'p1', portion: 'large', meal: 'dinner' })
  })

  it('refuses a food with no name', async () => {
    expect(await setup().run({ id: null, draft: { ...draft, name: '' } })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })

  it('refuses to change a food that is not there', async () => {
    expect(await setup().run({ id: 'gone', draft })).toEqual({ ok: false, error: 'not-found' })
  })
})
