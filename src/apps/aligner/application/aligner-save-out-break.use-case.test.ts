import { describe, expect, it } from 'vitest'
import type { Treatment } from '../domain/aligner-treatment.entity'
import { createMemoryOutBreakRepository } from './aligner-out-break.memory-repository'
import { createMemoryTreatmentRepository } from './aligner-treatment.memory-repository'
import { saveOutBreak } from './aligner-save-out-break.use-case'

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

const at = (hour: number) => new Date(2026, 11, 12, hour)

const setup = (seed: Treatment[] = [treatment]) => {
  const outBreaks = createMemoryOutBreakRepository()
  const run = saveOutBreak({
    treatments: createMemoryTreatmentRepository(seed),
    outBreaks,
    newId: () => 'b1',
  })
  return { outBreaks, run }
}

describe('saveOutBreak', () => {
  it('adds a missed break, then corrects it', async () => {
    const { outBreaks, run } = setup()
    await run({ id: null, times: { startedAt: at(12), endedAt: at(13) } })
    await run({ id: 'b1', times: { startedAt: at(12), endedAt: at(14) } })
    expect(await outBreaks.listForTreatment('t1')).toEqual([
      { id: 'b1', treatmentId: 't1', startedAt: at(12), endedAt: at(14) },
    ])
  })

  it('refuses a break that ends before it starts', async () => {
    const result = await setup().run({ id: null, times: { startedAt: at(13), endedAt: at(12) } })
    expect(result).toEqual({ ok: false, error: 'invalid-input' })
  })

  it('refuses to correct a break that is not there', async () => {
    const result = await setup().run({ id: 'gone', times: { startedAt: at(12), endedAt: at(13) } })
    expect(result).toEqual({ ok: false, error: 'not-found' })
  })

  it('needs a treatment', async () => {
    const result = await setup([]).run({ id: null, times: { startedAt: at(12), endedAt: at(13) } })
    expect(result).toEqual({ ok: false, error: 'no-treatment' })
  })
})
