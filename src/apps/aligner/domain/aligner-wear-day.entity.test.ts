import { describe, expect, it } from 'vitest'
import type { OutBreak } from './aligner-out-break.entity'
import { goalProgress, wearDay } from './aligner-wear-day.entity'

const at = (hour: number, minute = 0, date = 12) => new Date(2026, 11, date, hour, minute)
const outBreak = (id: string, startedAt: Date, endedAt: Date | null): OutBreak => ({
  id,
  treatmentId: 't1',
  startedAt,
  endedAt,
})
const day = at(0)
const longAgo = new Date(2026, 0, 1)

describe('wearDay', () => {
  it('counts a whole past day as worn when nothing was logged', () => {
    const result = wearDay({ day, treatmentStartedAt: longAgo, breaks: [], now: at(9, 0, 13) })

    expect(result.wornMinutes).toBe(24 * 60)
    expect(result.outMinutes).toBe(0)
    expect(result.segments).toHaveLength(1)
  })

  it('splits the day around breaks, in time order', () => {
    const breaks = [outBreak('b2', at(19), at(19, 45)), outBreak('b1', at(8), at(8, 30))]
    const result = wearDay({ day, treatmentStartedAt: longAgo, breaks, now: at(9, 0, 13) })

    expect(result.segments.map(({ kind, breakId }) => [kind, breakId])).toEqual([
      ['in', null],
      ['out', 'b1'],
      ['in', null],
      ['out', 'b2'],
      ['in', null],
    ])
    expect(result.outMinutes).toBe(75)
    expect(result.wornMinutes).toBe(24 * 60 - 75)
  })

  it('stops at now on the current day, and marks the live stretch', () => {
    const result = wearDay({ day, treatmentStartedAt: longAgo, breaks: [], now: at(10) })

    expect(result.wornMinutes).toBe(600)
    expect(result.segments.at(-1)?.isLive).toBe(true)
  })

  it('treats an open break as running until now', () => {
    const breaks = [outBreak('b1', at(9, 30), null)]
    const result = wearDay({ day, treatmentStartedAt: longAgo, breaks, now: at(10) })

    expect(result.outMinutes).toBe(30)
    expect(result.segments.at(-1)).toMatchObject({ kind: 'out', breakId: 'b1', isLive: true })
  })

  it('clips a break that crosses midnight to the day being shown', () => {
    const breaks = [outBreak('b1', at(23, 0, 11), at(1))]
    const result = wearDay({ day, treatmentStartedAt: longAgo, breaks, now: at(9, 0, 13) })

    expect(result.outMinutes).toBe(60)
  })

  it('merges overlapping breaks without counting the overlap twice as worn', () => {
    const breaks = [outBreak('b1', at(8), at(9)), outBreak('b2', at(8, 30), at(9, 30))]
    const result = wearDay({ day, treatmentStartedAt: longAgo, breaks, now: at(10) })

    expect(result.wornMinutes).toBe(8 * 60 + 30)
  })

  it('counts nothing before the treatment started', () => {
    const result = wearDay({ day, treatmentStartedAt: at(18), breaks: [], now: at(9, 0, 13) })

    expect(result.wornMinutes).toBe(6 * 60)
  })

  it('shows nothing for a day after now', () => {
    const tomorrow = at(0, 0, 13)
    const result = wearDay({ day: tomorrow, treatmentStartedAt: longAgo, breaks: [], now: at(10) })

    expect(result).toEqual({ segments: [], wornMinutes: 0, outMinutes: 0 })
  })
})

describe('goalProgress', () => {
  it('is the share of the goal, capped at the goal', () => {
    expect(goalProgress(11 * 60, 22)).toBe(0.5)
    expect(goalProgress(23 * 60, 22)).toBe(1)
  })
})
