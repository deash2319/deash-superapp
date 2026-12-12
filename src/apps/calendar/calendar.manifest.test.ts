import { describe, expect, it } from 'vitest'
import { calendarManifest } from './calendar.manifest'

describe('calendarManifest', () => {
  it('uses the folder name as its slug, so its routes, schema and theme line up', () => {
    expect(calendarManifest.slug).toBe('calendar')
  })

  it('keeps the old app’s name for the install icon', () => {
    expect(calendarManifest.name).toBe('deashcal')
    expect(calendarManifest.shortName).toBe('deashcal')
  })
})
