import { describe, expect, it } from 'vitest'
import { calendarManifest } from './calendar.manifest'

describe('calendarManifest', () => {
  it('uses the folder name as its slug, so its routes, schema and theme line up', () => {
    expect(calendarManifest.slug).toBe('calendar')
  })

  it('shows as Calendar on the hub and under the install icon', () => {
    expect(calendarManifest.name).toBe('Calendar')
    expect(calendarManifest.shortName).toBe('Calendar')
  })
})
