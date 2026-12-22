import { describe, expect, it } from 'vitest'
import {
  ALIGNER_ERRORS,
  CLOSE_TO_GOAL_HOURS,
  DAY_FACES,
  LONG_BREAK_MINUTES,
  NOTE_MAX_LENGTH,
  PHOTO_ANGLES,
  TRAY_COLOURS,
  TREATMENT_DEFAULTS,
  WEAR_SEGMENT_KINDS,
} from './aligner.constants'

describe('aligner constants', () => {
  it('shows the photo angles left to right', () => {
    expect(PHOTO_ANGLES).toEqual(['left', 'front', 'right'])
  })

  it('starts a treatment with values the settings form accepts', () => {
    expect(TREATMENT_DEFAULTS.totalTrays).toBeGreaterThan(0)
    expect(TREATMENT_DEFAULTS.daysPerTray).toBeGreaterThan(0)
    expect(TREATMENT_DEFAULTS.extraDays).toBeGreaterThanOrEqual(0)
    expect(TREATMENT_DEFAULTS.goalHours).toBeGreaterThan(0)
    expect(TREATMENT_DEFAULTS.goalHours).toBeLessThanOrEqual(24)
  })

  it('asks before saving a break longer than a day', () => {
    expect(LONG_BREAK_MINUTES).toBe(24 * 60)
  })

  it('keeps notes short', () => {
    expect(NOTE_MAX_LENGTH).toBe(200)
  })

  it('lists each segment kind and each error once', () => {
    expect(new Set(WEAR_SEGMENT_KINDS).size).toBe(WEAR_SEGMENT_KINDS.length)
    expect(new Set(ALIGNER_ERRORS).size).toBe(ALIGNER_ERRORS.length)
  })

  it('counts a day up to two hours short of the goal as close', () => {
    expect(CLOSE_TO_GOAL_HOURS).toBe(2)
  })

  it('lists each day face and five tray colours once, in their order', () => {
    expect(new Set(DAY_FACES).size).toBe(DAY_FACES.length)
    expect(TRAY_COLOURS).toEqual(['lilac', 'mint', 'peach', 'sky', 'butter'])
  })
})
