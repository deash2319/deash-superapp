import { describe, expect, it } from 'vitest'
import { createMemoryTreatmentRepository } from './aligner-treatment.memory-repository'

const treatment = (id: string, currentTray = 1) => ({
  id,
  wearerId: 'w1',
  startedAt: new Date(2026, 10, 1),
  trayStartedAt: new Date(2026, 10, 1),
  totalTrays: 23,
  currentTray,
  daysPerTray: 7,
  extraDays: 0,
  goalHours: 22,
})

describe('memory treatment repository', () => {
  it('has no current treatment before setup', async () => {
    expect(await createMemoryTreatmentRepository().findCurrent()).toBeNull()
  })

  it('returns the treatment it started with', async () => {
    const treatments = createMemoryTreatmentRepository([treatment('t1')])
    expect(await treatments.findCurrent()).toEqual(treatment('t1'))
  })

  it('replaces the treatment with the same id', async () => {
    const treatments = createMemoryTreatmentRepository([treatment('t1')])
    await treatments.save(treatment('t1', 5))
    expect(await treatments.findCurrent()).toEqual(treatment('t1', 5))
  })

  it('treats the newest saved treatment as the current one', async () => {
    const treatments = createMemoryTreatmentRepository([treatment('t1')])
    await treatments.save(treatment('t2'))
    expect(await treatments.findCurrent()).toEqual(treatment('t2'))
  })
})
