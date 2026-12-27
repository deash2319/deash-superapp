import { describe, expect, it } from 'vitest'
import type { Treatment } from '../domain/aligner-treatment.entity'
import { createMemoryOutBreakRepository } from './aligner-out-break.memory-repository'
import { createMemoryTreatmentRepository } from './aligner-treatment.memory-repository'
import { toggleAligners } from './aligner-toggle-aligners.use-case'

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

const now = new Date(2026, 11, 12, 14)
const later = new Date(2026, 11, 12, 14, 20)

describe('toggleAligners', () => {
  it('opens a break, then closes the same one', async () => {
    const outBreaks = createMemoryOutBreakRepository()
    const run = toggleAligners({
      treatments: createMemoryTreatmentRepository([treatment]),
      outBreaks,
      newId: () => 'b1',
    })

    expect(await run(now)).toEqual({
      ok: true,
      value: { id: 'b1', treatmentId: 't1', startedAt: now, endedAt: null },
    })
    await run(later)
    expect(await outBreaks.listForTreatment('t1')).toEqual([
      { id: 'b1', treatmentId: 't1', startedAt: now, endedAt: later },
    ])
  })

  it('closes a break tapped back in at the very time it was opened', async () => {
    const outBreaks = createMemoryOutBreakRepository()
    const run = toggleAligners({
      treatments: createMemoryTreatmentRepository([treatment]),
      outBreaks,
      newId: () => 'b1',
    })
    await run(now)
    await run(now)
    // The database refuses a break that does not end after it starts.
    expect(await outBreaks.listForTreatment('t1')).toEqual([
      { id: 'b1', treatmentId: 't1', startedAt: now, endedAt: new Date(2026, 11, 12, 14, 0, 1) },
    ])
  })

  it('needs a treatment', async () => {
    const run = toggleAligners({
      treatments: createMemoryTreatmentRepository(),
      outBreaks: createMemoryOutBreakRepository(),
      newId: () => 'b1',
    })
    expect(await run(now)).toEqual({ ok: false, error: 'no-treatment' })
  })
})
