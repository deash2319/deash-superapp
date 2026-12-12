import { describe, expect, it } from 'vitest'
import type { Treatment } from '../domain/aligner-treatment.entity'
import { createMemoryTreatmentRepository } from './aligner-treatment.memory-repository'
import { startNextTray } from './aligner-start-next-tray.use-case'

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

const now = new Date(2026, 11, 12, 21)

describe('startNextTray', () => {
  it('moves to the next tray from now', async () => {
    const treatments = createMemoryTreatmentRepository([treatment])
    const run = startNextTray({ treatments })
    const result = await run(now)
    expect(result.ok && result.value.currentTray).toBe(11)
    expect((await treatments.findCurrent())?.currentTray).toBe(11)
  })

  it('needs a treatment', async () => {
    const run = startNextTray({ treatments: createMemoryTreatmentRepository() })
    expect(await run(now)).toEqual({ ok: false, error: 'no-treatment' })
  })
})
