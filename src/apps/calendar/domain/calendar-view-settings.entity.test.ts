import { describe, expect, it } from 'vitest'
import { DEFAULT_VIEW_SETTINGS, viewSettingsChangeSchema } from './calendar-view-settings.entity'

describe('view settings', () => {
  it('start with the wide layout on a laptop, and free evenings off', () => {
    expect(DEFAULT_VIEW_SETTINGS).toEqual({ laptopLayout: 'wide', showsFreeEvenings: false })
  })

  it('change one at a time, to a layout that exists', () => {
    expect(viewSettingsChangeSchema.parse({ laptopLayout: 'phone' })).toEqual({
      laptopLayout: 'phone',
    })
    expect(viewSettingsChangeSchema.parse({ showsFreeEvenings: true })).toEqual({
      showsFreeEvenings: true,
    })
    expect(viewSettingsChangeSchema.safeParse({ laptopLayout: 'tall' }).success).toBe(false)
  })

  it('refuse a change that changes nothing', () => {
    expect(viewSettingsChangeSchema.safeParse({}).success).toBe(false)
  })
})
