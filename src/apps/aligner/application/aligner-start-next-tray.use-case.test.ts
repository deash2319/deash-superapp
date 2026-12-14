import { describe, expect, it } from 'vitest'
import type { Treatment } from '../domain/aligner-treatment.entity'
import { createMemoryTrayChangeRepository } from './aligner-tray-change.memory-repository'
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

const setup = (seed: Treatment[] = [treatment]) => {
  const treatments = createMemoryTreatmentRepository(seed)
  const trayChanges = createMemoryTrayChangeRepository()
  const run = startNextTray({ treatments, trayChanges, newId: () => 'c1' })
  return { treatments, trayChanges, run }
}

describe('startNextTray', () => {
  it('moves to the next tray from now', async () => {
    const { treatments, run } = setup()
    const result = await run(now)
    expect(result.ok && result.value.currentTray).toBe(11)
    expect((await treatments.findCurrent())?.currentTray).toBe(11)
  })

  it('records the change, so past days keep their own tray', async () => {
    const { trayChanges, run } = setup()
    await run(now)
    expect(await trayChanges.listForTreatment('t1')).toEqual([
      { id: 'c1', treatmentId: 't1', tray: 11, startedAt: now },
    ])
  })

  it('records nothing on the last tray, which stays the last', async () => {
    const { trayChanges, run } = setup([{ ...treatment, currentTray: 23 }])
    await run(now)
    expect(await trayChanges.listForTreatment('t1')).toEqual([])
  })

  it('needs a treatment', async () => {
    const { run } = setup([])
    expect(await run(now)).toEqual({ ok: false, error: 'no-treatment' })
  })
})
