import { describe, expect, it } from 'vitest'
import type { Treatment } from '../domain/aligner-treatment.entity'
import { createMemoryTreatmentRepository } from './aligner-treatment.memory-repository'
import { keepTrayLonger } from './aligner-keep-tray-longer.use-case'

const treatment: Treatment = {
  id: 't1',
  wearerId: 'w1',
  startedAt: new Date(2026, 9, 1, 9),
  trayStartedAt: new Date(2026, 11, 9, 21),
  totalTrays: 23,
  currentTray: 10,
  daysPerTray: 7,
  extraDays: 0,
  goalHours: 22,
}

describe('keepTrayLonger', () => {
  it('keeps the tray one more week', async () => {
    const treatments = createMemoryTreatmentRepository([treatment])
    const run = keepTrayLonger({ treatments })
    const result = await run()
    expect(result.ok && result.value.extraDays).toBe(7)
    expect((await treatments.findCurrent())?.extraDays).toBe(7)
  })

  it('needs a treatment', async () => {
    const run = keepTrayLonger({ treatments: createMemoryTreatmentRepository() })
    expect(await run()).toEqual({ ok: false, error: 'no-treatment' })
  })
})
