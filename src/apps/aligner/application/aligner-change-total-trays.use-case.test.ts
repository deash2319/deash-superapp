import { describe, expect, it } from 'vitest'
import type { Treatment } from '../domain/aligner-treatment.entity'
import { createMemoryTreatmentRepository } from './aligner-treatment.memory-repository'
import { changeTotalTrays } from './aligner-change-total-trays.use-case'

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

describe('changeTotalTrays', () => {
  it('adds trays', async () => {
    const treatments = createMemoryTreatmentRepository([treatment])
    const run = changeTotalTrays({ treatments })
    const result = await run(2)
    expect(result.ok && result.value.totalTrays).toBe(25)
    expect((await treatments.findCurrent())?.totalTrays).toBe(25)
  })

  it('refuses part of a tray', async () => {
    const treatments = createMemoryTreatmentRepository([treatment])
    expect(await changeTotalTrays({ treatments })(0.5)).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })

  it('needs a treatment', async () => {
    const run = changeTotalTrays({ treatments: createMemoryTreatmentRepository() })
    expect(await run(2)).toEqual({ ok: false, error: 'no-treatment' })
  })
})
