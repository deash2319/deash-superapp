import { expect, it } from 'vitest'
import { DEFAULT_VIEW_SETTINGS } from '../domain/calendar-view-settings.entity'
import { createMemoryViewSettingsRepository } from './calendar-view-settings.memory-repository'

it('starts on the defaults and keeps each change beside the others', async () => {
  const settings = createMemoryViewSettingsRepository()
  expect(await settings.load()).toEqual(DEFAULT_VIEW_SETTINGS)
  await settings.save({ laptopLayout: 'phone' })
  await settings.save({ showsFreeEvenings: true })
  expect(await settings.load()).toEqual({ laptopLayout: 'phone', showsFreeEvenings: true })
})
