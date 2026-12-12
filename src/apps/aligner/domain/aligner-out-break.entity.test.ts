import { describe, expect, it } from 'vitest'
import { findOpenBreak, outBreakTimesSchema } from './aligner-out-break.entity'

describe('out breaks', () => {
  it('finds the break that is still open', () => {
    const closed = { id: 'b1', treatmentId: 't1', startedAt: new Date(1), endedAt: new Date(2) }
    const open = { id: 'b2', treatmentId: 't1', startedAt: new Date(3), endedAt: null }

    expect(findOpenBreak([closed, open])).toBe(open)
    expect(findOpenBreak([closed])).toBeUndefined()
  })

  it('needs a past break to end after it starts', () => {
    const start = new Date(2026, 11, 12, 9)
    const later = new Date(2026, 11, 12, 10)

    expect(outBreakTimesSchema.safeParse({ startedAt: start, endedAt: later }).success).toBe(true)
    expect(outBreakTimesSchema.safeParse({ startedAt: later, endedAt: start }).success).toBe(false)
    expect(outBreakTimesSchema.safeParse({ startedAt: start, endedAt: start }).success).toBe(false)
  })
})
