import { describe, expect, it } from 'vitest'
import { createMemorySharedTreatmentRepository } from './aligner-shared-treatment.memory-repository'

const treatment = {
  id: 't2',
  wearerId: 'w2',
  startedAt: new Date(2026, 10, 1),
  trayStartedAt: new Date(2026, 10, 1),
  totalTrays: 23,
  currentTray: 4,
  daysPerTray: 7,
  extraDays: 0,
  goalHours: 22,
}

describe('memory shared treatment repository', () => {
  it('has nothing to view when nobody else has a treatment', async () => {
    expect(await createMemorySharedTreatmentRepository().findShared()).toBeNull()
  })

  it('returns the other wearer it started with', async () => {
    const shared = { treatment, wearerName: 'Alex' }
    expect(await createMemorySharedTreatmentRepository(shared).findShared()).toEqual(shared)
  })
})
