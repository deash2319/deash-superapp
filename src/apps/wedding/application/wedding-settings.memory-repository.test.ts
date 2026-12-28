import { expect, it } from 'vitest'
import { createMemorySettingsRepository } from './wedding-settings.memory-repository'

it('has no settings until they are saved', async () => {
  const settings = createMemorySettingsRepository()
  expect(await settings.find()).toBeNull()
  const saved = {
    weddingDate: '2030-06-01',
    budgetCents: 800000,
    defaultTableSeats: 8,
    dinnerPaxLimit: null,
    replyBy: null,
  }
  await settings.save(saved)
  expect(await settings.find()).toEqual(saved)
})
