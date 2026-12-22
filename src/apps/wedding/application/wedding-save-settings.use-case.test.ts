import { expect, it } from 'vitest'
import { saveSettings } from './wedding-save-settings.use-case'
import { createMemorySettingsRepository } from './wedding-settings.memory-repository'

it('saves good settings and refuses bad ones', async () => {
  const settings = createMemorySettingsRepository()
  const save = saveSettings({ settings })
  const good = {
    weddingDate: '2030-06-01',
    budgetCents: 800000,
    defaultTableSeats: 8,
    dinnerPaxLimit: 180,
    replyBy: null,
  }
  expect(await save(good)).toEqual({ ok: true, value: good })
  expect(await settings.find()).toEqual(good)
  expect(await save({ ...good, defaultTableSeats: 0 })).toEqual({
    ok: false,
    error: 'invalid-input',
  })
  expect(await settings.find()).toEqual(good)
})
