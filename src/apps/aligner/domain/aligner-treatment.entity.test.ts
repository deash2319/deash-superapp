import { describe, expect, it } from 'vitest'
import {
  resizeTreatment,
  extendTray,
  advanceTray,
  trayInfo,
  treatmentProgress,
  treatmentSettingsSchema,
  weekOfTreatment,
  type Treatment,
} from './aligner-treatment.entity'

const treatment: Treatment = {
  id: 't1',
  wearerId: 'u1',
  startedAt: new Date(2026, 9, 1, 9),
  trayStartedAt: new Date(2026, 11, 8, 21),
  totalTrays: 23,
  currentTray: 10,
  daysPerTray: 7,
  extraDays: 0,
  goalHours: 22,
}

describe('trayInfo', () => {
  it('counts the tray day from 1 and plans the next change', () => {
    const info = trayInfo(treatment, new Date(2026, 11, 12, 8))

    expect(info.day).toBe(5)
    expect(info.plannedDays).toBe(7)
    expect(info.nextChange).toEqual(new Date(2026, 11, 15, 21))
  })

  it('pushes the next change back by the extra days', () => {
    const info = trayInfo({ ...treatment, extraDays: 2 }, new Date(2026, 11, 12))

    expect(info.plannedDays).toBe(9)
    expect(info.nextChange).toEqual(new Date(2026, 11, 17, 21))
  })
})

describe('treatment progress', () => {
  it('counts finished trays and the percentage done', () => {
    expect(treatmentProgress(treatment)).toEqual({ traysDone: 9, percent: 39 })
  })

  it('numbers weeks from the start of treatment', () => {
    expect(weekOfTreatment(treatment, new Date(2026, 9, 1, 8))).toBe(1)
    expect(weekOfTreatment(treatment, new Date(2026, 9, 8))).toBe(2)
    expect(weekOfTreatment(treatment, new Date(2026, 8, 20))).toBe(1)
  })
})

describe('tray changes', () => {
  it('starts the next tray now and clears the extra days', () => {
    const now = new Date(2026, 11, 15, 21)
    const next = advanceTray({ ...treatment, extraDays: 2 }, now)

    expect(next).toMatchObject({ currentTray: 11, trayStartedAt: now, extraDays: 0 })
  })

  it('stays on the last tray', () => {
    const last = { ...treatment, currentTray: 23 }
    expect(advanceTray(last, new Date()).currentTray).toBe(23)
  })

  it('keeps a tray one more week, or the days asked for', () => {
    expect(extendTray(treatment).extraDays).toBe(7)
    expect(extendTray({ ...treatment, extraDays: 7 }).extraDays).toBe(14)
    expect(extendTray(treatment, 2).extraDays).toBe(2)
  })

  it('never removes the tray in use', () => {
    expect(resizeTreatment(treatment, 1).totalTrays).toBe(24)
    expect(resizeTreatment({ ...treatment, totalTrays: 10 }, -1).totalTrays).toBe(10)
  })
})

describe('treatmentSettingsSchema', () => {
  const settings = {
    startedAt: treatment.startedAt,
    trayStartedAt: treatment.trayStartedAt,
    totalTrays: 23,
    currentTray: 10,
    daysPerTray: 7,
    extraDays: 0,
    goalHours: 22,
  }

  it('accepts sensible settings', () => {
    expect(treatmentSettingsSchema.safeParse(settings).success).toBe(true)
  })

  it('rejects a current tray past the total', () => {
    const result = treatmentSettingsSchema.safeParse({ ...settings, currentTray: 24 })
    expect(result.success).toBe(false)
  })

  it('rejects a daily goal over 24 hours or a tray with no days', () => {
    expect(treatmentSettingsSchema.safeParse({ ...settings, goalHours: 25 }).success).toBe(false)
    expect(treatmentSettingsSchema.safeParse({ ...settings, daysPerTray: 0 }).success).toBe(false)
  })
})
