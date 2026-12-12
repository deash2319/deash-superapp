import { describe, expect, it } from 'vitest'
import type { TreatmentSettings } from '../domain/aligner-treatment.entity'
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
  return { treatments, run: startTreatment({ treatments, newId: () => 'new', wearerId: 'w1' }) }
}

describe('startTreatment', () => {
  it('saves the treatment for the wearer', async () => {
    const { treatments, run } = setup()
    const result = await run(settings)
    expect(result).toEqual({ ok: true, value: { id: 'new', wearerId: 'w1', ...settings } })
    expect(await treatments.findCurrent()).toEqual({ id: 'new', wearerId: 'w1', ...settings })
  })

  it('refuses a current tray past the total', async () => {
    const { run } = setup()
    expect(await run({ ...settings, currentTray: 30 })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })

  it('refuses a second treatment', async () => {
    const { run } = setup()
    await run(settings)
    expect(await run(settings)).toEqual({ ok: false, error: 'already-started' })
  })
})
