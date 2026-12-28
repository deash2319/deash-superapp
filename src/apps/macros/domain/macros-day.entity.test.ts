import { describe, expect, it } from 'vitest'
import { addDaysToKey, formatDayTitle, toDateKey, weekEndingOn } from './macros-day.entity'

describe('day keys', () => {
  it('uses the local calendar day', () => {
    expect(toDateKey(new Date(2026, 11, 12, 23, 59))).toBe('2026-12-12')
  })

  it('moves across months', () => {
    expect(addDaysToKey('2026-12-01', -1)).toBe('2026-11-30')
  })

  it('lists a week oldest first', () => {
    expect(weekEndingOn('2026-12-12')).toEqual([
      '2026-12-06',
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
    ])
  })

  it('names today and yesterday', () => {
    expect(formatDayTitle('2026-12-12', '2026-12-12')).toBe('Today')
    expect(formatDayTitle('2026-12-11', '2026-12-12')).toBe('Yesterday')
    expect(formatDayTitle('2026-12-08', '2026-12-12')).toContain('8')
  })
})
