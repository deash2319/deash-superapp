// @vitest-environment node
import { expect, it } from 'vitest'
import { shiftDay, shortDay, weekday, weekEnding } from './hub-day-label'

it('names days without depending on where the server is', () => {
  expect(shortDay('2026-12-28')).toBe('Mon 28 Dec')
  expect(weekday('2026-12-28')).toBe('Mon')
})

it('moves across a year end', () => {
  expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01')
  expect(weekEnding('2027-01-02')).toEqual([
    '2026-12-27',
    '2026-12-28',
    '2026-12-29',
    '2026-12-30',
    '2026-12-31',
    '2027-01-01',
    '2027-01-02',
  ])
})
