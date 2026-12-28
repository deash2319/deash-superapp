import { describe, expect, it } from 'vitest'
import { dayFromAddress, dayHref } from './macros-day-href'

describe('dayHref', () => {
  it('opens today plainly, and another day with ?day=', () => {
    expect(dayHref('2026-12-17', '2026-12-17')).toBe('/macros')
    expect(dayHref('2026-12-01', '2026-12-17')).toBe('/macros?day=2026-12-01')
  })
})

describe('dayFromAddress', () => {
  const range = { today: '2026-12-17', oldest: '2026-10-19' }

  it('takes a loaded past day', () => {
    expect(dayFromAddress('2026-12-01', range)).toBe('2026-12-01')
    expect(dayFromAddress('2026-10-19', range)).toBe('2026-10-19')
  })

  it('falls back to today for today, the future, too long ago or nonsense', () => {
    for (const day of ['2026-12-17', '2026-12-18', '2026-10-18', 'yesterday', '', undefined]) {
      expect(dayFromAddress(day, range)).toBeNull()
    }
  })
})
