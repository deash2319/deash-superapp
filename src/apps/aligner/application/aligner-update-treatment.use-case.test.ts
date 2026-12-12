import { describe, expect, it } from 'vitest'
import type { Treatment, TreatmentSettings } from '../domain/aligner-treatment.entity'
import { createMemoryTreatmentRepository } from './aligner-treatment.memory-repository'
import { updateTreatment } from './aligner-update-treatment.use-case'

const settings: TreatmentSettings = {
  startedAt: new Date(2026, 9, 1, 9),
  trayStartedAt: new Date(2026, 11, 9, 21),
  totalTrays: 23,
  currentTray: 10,
  daysPerTray: 7,
  extraDays: 0,
  goalHours: 22,
}

const treatment: Treatment = { id: 't1', wearerId: 'w1', ...settings }

describe('updateTreatment', () => {
  it('saves the new numbers on the same treatment', async () => {
    const treatments = createMemoryTreatmentRepository([treatment])
    const result = await updateTreatment({ treatments })({ ...settings, goalHours: 20 })
    expect(result).toEqual({ ok: true, value: { ...treatment, goalHours: 20 } })
    expect((await treatments.findCurrent())?.goalHours).toBe(20)
  })

  it('refuses numbers the rules do not allow', async () => {
    const treatments = createMemoryTreatmentRepository([treatment])
    const result = await updateTreatment({ treatments })({ ...settings, goalHours: 30 })
    expect(result).toEqual({ ok: false, error: 'invalid-input' })
  })

  it('needs a treatment', async () => {
    const treatments = createMemoryTreatmentRepository()
    const result = await updateTreatment({ treatments })(settings)
    expect(result).toEqual({ ok: false, error: 'no-treatment' })
  })
})
