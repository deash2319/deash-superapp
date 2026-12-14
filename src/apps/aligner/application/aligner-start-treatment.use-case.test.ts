import { describe, expect, it } from 'vitest'
import type { TreatmentSettings } from '../domain/aligner-treatment.entity'
import { createMemoryTrayChangeRepository } from './aligner-tray-change.memory-repository'
import { createMemoryTreatmentRepository } from './aligner-treatment.memory-repository'
import { startTreatment } from './aligner-start-treatment.use-case'

const settings: TreatmentSettings = {
  startedAt: new Date(2026, 9, 1, 9),
  trayStartedAt: new Date(2026, 11, 9, 21),
  totalTrays: 23,
  currentTray: 10,
  daysPerTray: 7,
  extraDays: 0,
  goalHours: 22,
}

const setup = () => {
  const treatments = createMemoryTreatmentRepository()
  const trayChanges = createMemoryTrayChangeRepository()
  let count = 0
  const newId = () => (count++ === 0 ? 'new' : `c${count - 1}`)
  return {
    treatments,
    trayChanges,
    run: startTreatment({ treatments, trayChanges, newId, wearerId: 'w1' }),
  }
}

describe('startTreatment', () => {
  it('saves the treatment for the wearer', async () => {
    const { treatments, run } = setup()
    const result = await run(settings)
    expect(result).toEqual({ ok: true, value: { id: 'new', wearerId: 'w1', ...settings } })
    expect(await treatments.findCurrent()).toEqual({ id: 'new', wearerId: 'w1', ...settings })
  })

  it('starts the tray history: tray 1 from the start, the tray in use from when it started', async () => {
    const { trayChanges, run } = setup()
    await run(settings)
    expect(await trayChanges.listForTreatment('new')).toEqual([
      { id: 'c1', treatmentId: 'new', tray: 1, startedAt: settings.startedAt },
      { id: 'c2', treatmentId: 'new', tray: 10, startedAt: settings.trayStartedAt },
    ])
  })

  it('records one change when starting on tray 1', async () => {
    const { trayChanges, run } = setup()
    await run({ ...settings, currentTray: 1 })
    expect(await trayChanges.listForTreatment('new')).toEqual([
      { id: 'c1', treatmentId: 'new', tray: 1, startedAt: settings.trayStartedAt },
    ])
  })

  it('refuses a current tray past the total', async () => {
    const { run } = setup()
    expect(await run({ ...settings, currentTray: 30 })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })

  it('refuses a second treatment', async () => {
    const { run, trayChanges } = setup()
    await run(settings)
    expect(await run(settings)).toEqual({ ok: false, error: 'already-started' })
    expect(await trayChanges.listForTreatment('new')).toHaveLength(2)
  })
})
