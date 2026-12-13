import { describe, expect, it } from 'vitest'
import { dayLabel, timeLabel, toDayKey } from './fitness-day.entity'

describe('toDayKey', () => {
  it('uses local time and pads', () => {
    expect(toDayKey(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05')
  })
})

describe('dayLabel', () => {
  const now = new Date(2026, 11, 12, 18, 0)

  it('names today and yesterday', () => {
    expect(dayLabel(new Date(2026, 11, 12, 7), now)).toBe('Today')
    expect(dayLabel(new Date(2026, 11, 11, 7), now)).toBe('Yesterday')
  })

  it('gives a short date for older days', () => {
    expect(dayLabel(new Date(2026, 11, 7), now)).toBe('Mon 7 Dec')
  })
})

describe('timeLabel', () => {
  it('shows hours and minutes', () => {
    expect(timeLabel(new Date(2026, 11, 12, 19, 5))).toMatch(/7:05|19:05/)
  })
})
