import { describe, expect, it, vi } from 'vitest'
import { saveViewSettings } from './calendar-save-view-settings.use-case'
import { createMemoryViewSettingsRepository } from './calendar-view-settings.memory-repository'

describe('saveViewSettings', () => {
  it('saves the change', async () => {
    const settings = createMemoryViewSettingsRepository()
    const save = saveViewSettings({ settings })
    expect(await save({ laptopLayout: 'phone' })).toEqual({ ok: true, value: undefined })
    expect(await settings.load()).toMatchObject({ laptopLayout: 'phone' })
  })

  it('refuses a layout that does not exist, and saves nothing', async () => {
    const settings = createMemoryViewSettingsRepository()
    const write = vi.spyOn(settings, 'save')
    const save = saveViewSettings({ settings })
    expect(await save({ laptopLayout: 'tall' as never })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(write).not.toHaveBeenCalled()
  })
})
