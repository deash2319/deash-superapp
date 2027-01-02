import { expect, it } from 'vitest'
import { defaultSettings } from '../domain/pins-settings.entity'
import { createMemoryRowRepository } from './pins-row.memory-repository'
import { readSettings, saveSettings } from './pins-save-settings.use-case'

const build = () => ({
  settings: createMemoryRowRepository([{ ...defaultSettings('theirs', 'them'), country: 'JP' }]),
  newId: () => 'mine',
  personId: 'me',
})

it('starts from the defaults and never from the other person’s', async () => {
  expect(await readSettings(build())).toEqual(defaultSettings('mine', 'me'))
})

it('changes one thing and keeps the rest', async () => {
  const deps = build()
  await saveSettings(deps)({ country: 'KR' })
  await saveSettings(deps)({ isDateNightOn: false })
  expect(await readSettings(deps)).toMatchObject({
    country: 'KR',
    isDateNightOn: false,
    isAfterVisitOn: true,
  })
  expect(await saveSettings(deps)({ country: 'Korea' })).toEqual({
    ok: false,
    error: 'invalid-input',
  })
})
