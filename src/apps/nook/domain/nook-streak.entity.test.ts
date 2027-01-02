import { describe, expect, it } from 'vitest'
import { streakLabel, streakOn } from './nook-streak.entity'

describe('streakOn', () => {
  it('counts back from today', () => {
    expect(streakOn(['2027-01-02', '2027-01-01', '2026-12-31', '2026-12-29'], '2027-01-02')).toBe(3)
  })

  it('holds from yesterday until the day is over', () => {
    expect(streakOn(['2027-01-01', '2026-12-31'], '2027-01-02')).toBe(2)
  })

  it('is over after a whole day missed', () => {
    expect(streakOn(['2026-12-31', '2026-12-30'], '2027-01-02')).toBe(0)
    expect(streakOn([], '2027-01-02')).toBe(0)
  })
})

it('has nothing to say without one', () => {
  expect(streakLabel(0)).toBeNull()
  expect(streakLabel(1)).toBe('Day 1 of a new streak.')
  expect(streakLabel(6)).toBe("You've read 6 days in a row.")
})
