import { describe, expect, it } from 'vitest'
import type { Treatment } from './aligner-treatment.entity'
import { trayAt, trayChangeOf, trayOnDay, type TrayChange } from './aligner-tray-change.entity'

// Started tray 1 on 7 Dec at 5 PM; moved to tray 2 on 14 Dec at 12:40 PM.
const treatment: Treatment = {
  id: 't1',
  wearerId: 'u1',
  startedAt: new Date(2026, 11, 7, 17),
  trayStartedAt: new Date(2026, 11, 14, 12, 40),
  totalTrays: 23,
  currentTray: 2,
  daysPerTray: 7,
  extraDays: 0,
  goalHours: 22,
}

const change = (tray: number, startedAt: Date): TrayChange => ({
  id: `c${tray}`,
  treatmentId: 't1',
  tray,
  startedAt,
})

const history = [change(2, treatment.trayStartedAt), change(1, treatment.startedAt)]

describe('trayChangeOf', () => {
  it('records the tray in use and when it started', () => {
    expect(trayChangeOf(treatment, 'c9')).toEqual({
      id: 'c9',
      treatmentId: 't1',
      tray: 2,
      startedAt: treatment.trayStartedAt,
    })
  })
})

describe('trayAt', () => {
  it('is the tray in use from the moment it started', () => {
    expect(trayAt(treatment, history, treatment.trayStartedAt)).toBe(2)
    expect(trayAt(treatment, history, new Date(2026, 11, 20))).toBe(2)
  })

  it('is the last recorded tray before that, whatever order the history comes in', () => {
    expect(trayAt(treatment, history, new Date(2026, 11, 14, 12, 39))).toBe(1)
    expect(trayAt(treatment, history, new Date(2026, 11, 8))).toBe(1)
  })

  it('tells trays apart further back', () => {
    const later = { ...treatment, currentTray: 4, trayStartedAt: new Date(2026, 11, 28, 9) }
    const changes = [
      ...history,
      change(3, new Date(2026, 11, 21, 9)),
      change(4, later.trayStartedAt),
    ]
    expect(trayAt(later, changes, new Date(2026, 11, 15))).toBe(2)
    expect(trayAt(later, changes, new Date(2026, 11, 22))).toBe(3)
    expect(trayAt(later, changes, new Date(2026, 11, 29))).toBe(4)
  })

  it('lets the treatment win over a history recorded after its tray started', () => {
    const corrected = { ...treatment, currentTray: 3 }
    expect(trayAt(corrected, history, new Date(2026, 11, 15))).toBe(3)
    expect(trayAt(corrected, history, new Date(2026, 11, 10))).toBe(1)
  })

  it('falls back to the earliest known tray, then the tray in use', () => {
    expect(trayAt(treatment, [change(1, new Date(2026, 11, 9))], new Date(2026, 11, 8))).toBe(1)
    expect(trayAt(treatment, [], new Date(2026, 11, 8))).toBe(2)
  })
})

describe('trayOnDay', () => {
  const now = new Date(2026, 11, 14, 19)

  it('shows the tray in at the end of a past day', () => {
    expect(trayOnDay(treatment, history, new Date(2026, 11, 13), now)).toBe(1)
    expect(trayOnDay(treatment, history, new Date(2026, 11, 7), now)).toBe(1)
  })

  it('shows the new tray on the day it was started', () => {
    expect(trayOnDay(treatment, history, new Date(2026, 11, 14), now)).toBe(2)
  })

  it('goes by now, not the end of the day, for today', () => {
    const morning = new Date(2026, 11, 14, 9)
    expect(trayOnDay(treatment, history, new Date(2026, 11, 14), morning)).toBe(1)
  })
})
