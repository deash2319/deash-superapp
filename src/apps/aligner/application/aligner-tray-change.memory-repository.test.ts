import { describe, expect, it } from 'vitest'
import { createMemoryTrayChangeRepository } from './aligner-tray-change.memory-repository'

const change = (id: string, tray: number, day: number, treatmentId = 't1') => ({
  id,
  treatmentId,
  tray,
  startedAt: new Date(2026, 11, day, 9),
})

describe('memory tray change repository', () => {
  it("lists only the treatment's changes, oldest first", async () => {
    const changes = createMemoryTrayChangeRepository([
      change('c2', 2, 14),
      change('c1', 1, 7),
      change('x1', 1, 7, 't2'),
    ])
    expect(await changes.listForTreatment('t1')).toEqual([change('c1', 1, 7), change('c2', 2, 14)])
  })

  it('adds a change', async () => {
    const changes = createMemoryTrayChangeRepository()
    await changes.add(change('c1', 1, 7))
    expect(await changes.listForTreatment('t1')).toEqual([change('c1', 1, 7)])
  })
})
