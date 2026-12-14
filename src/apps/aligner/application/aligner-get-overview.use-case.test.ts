import { describe, expect, it } from 'vitest'
import type { Treatment } from '../domain/aligner-treatment.entity'
import { createMemoryOutBreakRepository } from './aligner-out-break.memory-repository'
import { createMemoryPhotoCheckinRepository } from './aligner-photo-checkin.memory-repository'
import { createMemoryPhotoRepository } from './aligner-photo.memory-repository'
import { createMemoryTrayChangeRepository } from './aligner-tray-change.memory-repository'
import { createMemoryTreatmentRepository } from './aligner-treatment.memory-repository'
import { EMPTY_OVERVIEW, getOverview, overviewOf } from './aligner-get-overview.use-case'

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

const photos = { left: 'p/left.jpg', front: null, right: 'p/missing.jpg' }
const checkin = (id: string, takenOn: string) => ({
  id,
  treatmentId: 't1',
  takenOn,
  note: null,
  photos,
})

const trayChange = (id: string, treatmentId: string, tray: number, day: number) => ({
  id,
  treatmentId,
  tray,
  startedAt: new Date(2026, 9, day, 9),
})

const setup = (seed: Treatment[]) => {
  const outBreaks = createMemoryOutBreakRepository([
    { id: 'b1', treatmentId: 't1', startedAt: new Date(), endedAt: null },
  ])
  const checkins = createMemoryPhotoCheckinRepository([
    checkin('c1', '2026-10-01'),
    checkin('c2', '2026-10-08'),
  ])
  return {
    run: getOverview({
      treatments: createMemoryTreatmentRepository(seed),
      outBreaks,
      checkins,
      photos: createMemoryPhotoRepository({ seed: { 'p/left.jpg': 'blob:left' }, toUrl: String }),
      trayChanges: createMemoryTrayChangeRepository([trayChange('x1', 't1', 1, 1)]),
    }),
    outBreaks,
    checkins,
  }
}

describe('getOverview', () => {
  it('is empty before setup', async () => {
    expect(await setup([]).run()).toEqual(EMPTY_OVERVIEW)
  })

  it('lists check-ins newest first, with addresses for the photos that exist', async () => {
    const overview = await setup([treatment]).run()
    expect(overview.treatment).toEqual(treatment)
    expect(overview.breaks).toHaveLength(1)
    expect(overview.trayChanges.map((item) => item.id)).toEqual(['x1'])
    expect(overview.checkins.map((item) => item.id)).toEqual(['c2', 'c1'])
    expect(overview.photoUrls).toEqual({ 'p/left.jpg': 'blob:left' })
  })

  it('leaves out deleted rows', async () => {
    const { run, outBreaks, checkins } = setup([treatment])
    await outBreaks.softDelete('b1')
    await checkins.softDelete('c1')
    const overview = await run()
    expect(overview.breaks).toEqual([])
    expect(overview.checkins.map((item) => item.id)).toEqual(['c2'])
  })
})

describe('overviewOf', () => {
  it("gathers a given treatment's breaks, tray changes, check-ins and photo addresses", async () => {
    const overview = await overviewOf({
      outBreaks: createMemoryOutBreakRepository([
        { id: 'b1', treatmentId: 't1', startedAt: new Date(), endedAt: null },
        { id: 'b2', treatmentId: 'other', startedAt: new Date(), endedAt: null },
      ]),
      checkins: createMemoryPhotoCheckinRepository([checkin('c1', '2026-10-01')]),
      photos: createMemoryPhotoRepository({ seed: { 'p/left.jpg': 'blob:left' }, toUrl: String }),
      trayChanges: createMemoryTrayChangeRepository([
        trayChange('x2', 't1', 2, 8),
        trayChange('x1', 't1', 1, 1),
        trayChange('y1', 'other', 1, 1),
      ]),
    })(treatment)
    expect(overview.treatment).toEqual(treatment)
    expect(overview.breaks.map((item) => item.id)).toEqual(['b1'])
    expect(overview.trayChanges.map((item) => item.id)).toEqual(['x1', 'x2'])
    expect(overview.checkins.map((item) => item.id)).toEqual(['c1'])
    expect(overview.photoUrls).toEqual({ 'p/left.jpg': 'blob:left' })
  })
})
