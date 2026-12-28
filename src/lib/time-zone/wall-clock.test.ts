import { describe, expect, it } from 'vitest'
import { wallClockIn } from './wall-clock'

describe('wallClockIn', () => {
  it('gives the time a phone in that zone shows, with no zone attached', () => {
    const instant = new Date('2026-12-15T16:30:05Z')
    expect(wallClockIn('Asia/Singapore', instant)).toBe('2026-12-16T00:30:05')
    expect(wallClockIn('America/New_York', instant)).toBe('2026-12-15T11:30:05')
  })

  it('writes midnight as 00, not 24', () => {
    expect(wallClockIn('UTC', new Date('2026-12-15T00:00:00Z'))).toBe('2026-12-15T00:00:00')
  })
})
