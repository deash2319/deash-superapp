import { describe, expect, it } from 'vitest'
import {
  countdownLabel,
  DEFAULT_SETTINGS,
  daysToGo,
  settingsSchema,
} from './wedding-settings.entity'

describe('wedding settings', () => {
  it('starts with no date, no budget and six seats a table', () => {
    expect(DEFAULT_SETTINGS).toEqual({ weddingDate: null, budgetCents: null, defaultTableSeats: 6 })
  })

  it('checks the date, the budget and the seats', () => {
    const valid = { weddingDate: '2030-06-01', budgetCents: 800000, defaultTableSeats: 8 }
    expect(settingsSchema.safeParse(valid).success).toBe(true)
    expect(settingsSchema.safeParse({ ...valid, weddingDate: '2030-13-01' }).success).toBe(false)
    expect(settingsSchema.safeParse({ ...valid, budgetCents: -1 }).success).toBe(false)
    expect(settingsSchema.safeParse({ ...valid, defaultTableSeats: 0 }).success).toBe(false)
    expect(settingsSchema.safeParse({ ...valid, defaultTableSeats: 31 }).success).toBe(false)
  })

  it('counts the days to go', () => {
    expect(daysToGo({ ...DEFAULT_SETTINGS, weddingDate: '2030-06-01' }, '2030-05-22')).toBe(10)
    expect(daysToGo(DEFAULT_SETTINGS, '2030-05-22')).toBeNull()
  })

  it.each([
    [142, '142 days to go'],
    [1, 'Tomorrow'],
    [0, 'Today'],
    [-1, '1 day ago'],
    [-5, '5 days ago'],
    [null, null],
  ])('labels %s days as %j', (days, label) => {
    expect(countdownLabel(days)).toBe(label)
  })
})
