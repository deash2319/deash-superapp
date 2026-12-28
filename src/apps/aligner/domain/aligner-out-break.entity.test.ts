import { describe, expect, it } from 'vitest'
import { endBreak, findOpenBreak, isOpen, outBreakTimesSchema } from './aligner-out-break.entity'

describe('out breaks', () => {
  it('finds the break that is still open', () => {
    const closed = { id: 'b1', treatmentId: 't1', startedAt: new Date(1), endedAt: new Date(2) }
    const open = { id: 'b2', treatmentId: 't1', startedAt: new Date(3), endedAt: null }

    expect(findOpenBreak([closed, open])).toBe(open)
    expect(findOpenBreak([closed])).toBeUndefined()
  })

  it('treats a break with no end as still open', () => {
    const started = new Date(1)
    expect(isOpen({ id: 'b1', treatmentId: 't1', startedAt: started, endedAt: null })).toBe(true)
    expect(isOpen({ id: 'b1', treatmentId: 't1', startedAt: started, endedAt: new Date(2) })).toBe(
      false,
    )
  })

  it('ends an open break now, and always after it started', () => {
    const startedAt = new Date(2026, 11, 12, 9)
    const open = { id: 'b1', treatmentId: 't1', startedAt, endedAt: null }
    const later = new Date(2026, 11, 12, 9, 40)
    const aSecondAfter = new Date(2026, 11, 12, 9, 0, 1)

    expect(endBreak(open, later)).toEqual({ ...open, endedAt: later })
    expect(endBreak(open, startedAt)).toEqual({ ...open, endedAt: aSecondAfter })
    expect(endBreak(open, new Date(2026, 11, 12, 8, 59))).toEqual({
      ...open,
      endedAt: aSecondAfter,
    })
  })

  it('needs a past break to end after it starts', () => {
    const start = new Date(2026, 11, 12, 9)
    const later = new Date(2026, 11, 12, 10)

    expect(outBreakTimesSchema.safeParse({ startedAt: start, endedAt: later }).success).toBe(true)
    expect(outBreakTimesSchema.safeParse({ startedAt: later, endedAt: start }).success).toBe(false)
    expect(outBreakTimesSchema.safeParse({ startedAt: start, endedAt: start }).success).toBe(false)
  })
})
