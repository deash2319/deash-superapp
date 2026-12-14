import { describe, expect, it } from 'vitest'
import type { Treatment } from '../domain/aligner-treatment.entity'
import { createMemoryOutBreakRepository } from './aligner-out-break.memory-repository'
import { createMemoryPhotoCheckinRepository } from './aligner-photo-checkin.memory-repository'
import { createMemoryPhotoRepository } from './aligner-photo.memory-repository'
import { createMemorySharedTreatmentRepository } from './aligner-shared-treatment.memory-repository'
import { createMemoryTrayChangeRepository } from './aligner-tray-change.memory-repository'
import { getSharedOverview } from './aligner-get-shared-overview.use-case'

const treatment: Treatment = {
  id: 't2',
  wearerId: 'w2',
  startedAt: new Date(2026, 9, 1, 9),
  trayStartedAt: new Date(2026, 11, 9, 21),
  totalTrays: 23,
  currentTray: 6,
  daysPerTray: 7,
  extraDays: 0,
  goalHours: 22,
}

const run = (seed: Parameters<typeof createMemorySharedTreatmentRepository>[0]) =>
  getSharedOverview({
    shared: createMemorySharedTreatmentRepository(seed),
    outBreaks: createMemoryOutBreakRepository([
      { id: 'b1', treatmentId: 't2', startedAt: new Date(), endedAt: null },
    ]),
    checkins: createMemoryPhotoCheckinRepository([
      {
        id: 'c1',
        treatmentId: 't2',
        takenOn: '2026-10-01',
        note: null,
        photos: { left: null, front: 'p/front.jpg', right: null },
      },
    ]),
    photos: createMemoryPhotoRepository({ seed: { 'p/front.jpg': 'blob:front' }, toUrl: String }),
    trayChanges: createMemoryTrayChangeRepository([
      { id: 'x1', treatmentId: 't2', tray: 1, startedAt: new Date(2026, 9, 1, 9) },
    ]),
  })()

describe('getSharedOverview', () => {
  it('is null when nobody else in the household has a treatment', async () => {
    expect(await run(null)).toBeNull()
  })

  it("gives the other wearer's name and their treatment's data", async () => {
    const result = await run({ treatment, wearerName: 'Alex' })
    expect(result?.wearerName).toBe('Alex')
    expect(result?.overview.treatment).toEqual(treatment)
    expect(result?.overview.breaks.map((item) => item.id)).toEqual(['b1'])
    expect(result?.overview.trayChanges.map((item) => item.id)).toEqual(['x1'])
    expect(result?.overview.checkins.map((item) => item.id)).toEqual(['c1'])
    expect(result?.overview.photoUrls).toEqual({ 'p/front.jpg': 'blob:front' })
  })

  it('keeps a missing name as null so the screen can word around it', async () => {
    expect((await run({ treatment, wearerName: null }))?.wearerName).toBeNull()
  })
})
