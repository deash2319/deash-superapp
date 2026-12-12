import { describe, expect, it } from 'vitest'
import { appRegistry } from '../registry'
import { calendarManifest } from './calendar.manifest'

describe('calendarManifest', () => {
  it('uses the folder name as its slug and is in the app list', () => {
    expect(calendarManifest.slug).toBe('calendar')
    expect(appRegistry).toContain(calendarManifest)
  })

  it('keeps the old app’s name for the install icon', () => {
    expect(calendarManifest.name).toBe('deashcal')
    expect(calendarManifest.shortName).toBe('deashcal')
  })
})
