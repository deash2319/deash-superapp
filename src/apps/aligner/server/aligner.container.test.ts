import { describe, expect, it } from 'vitest'
import { createMemoryOutBreakRepository } from '../application/aligner-out-break.memory-repository'
import { createMemoryPhotoCheckinRepository } from '../application/aligner-photo-checkin.memory-repository'
import { createMemoryPhotoRepository } from '../application/aligner-photo.memory-repository'
import { createMemorySharedTreatmentRepository } from '../application/aligner-shared-treatment.memory-repository'
import { createMemoryTrayChangeRepository } from '../application/aligner-tray-change.memory-repository'
import { createMemoryTreatmentRepository } from '../application/aligner-treatment.memory-repository'
import { TREATMENT_DEFAULTS } from '../domain/aligner.constants'
import { createSupabaseFake } from '../../../../test/supabase-fake'
import {
  createAlignerContainer,
  createMockAlignerContainer,
  createSupabaseAlignerContainer,
} from './aligner.container'

const now = new Date(2026, 11, 12, 14, 0)

const emptyRepositories = () => ({
  treatments: createMemoryTreatmentRepository(),
  outBreaks: createMemoryOutBreakRepository(),
  checkins: createMemoryPhotoCheckinRepository(),
  photos: createMemoryPhotoRepository({ toUrl: () => 'blob:photo' }),
  trayChanges: createMemoryTrayChangeRepository(),
  shared: createMemorySharedTreatmentRepository(),
})

const settings = {
  startedAt: new Date(2026, 11, 1),
  trayStartedAt: new Date(2026, 11, 1),
  totalTrays: TREATMENT_DEFAULTS.totalTrays,
  currentTray: 1,
  daysPerTray: TREATMENT_DEFAULTS.daysPerTray,
  extraDays: TREATMENT_DEFAULTS.extraDays,
  goalHours: TREATMENT_DEFAULTS.goalHours,
}

describe('createAlignerContainer', () => {
  it('gives the use cases the wearer and the id maker it was built with', async () => {
    const app = createAlignerContainer(emptyRepositories(), {
      wearerId: 'w1',
      newId: () => 'fixed-id',
    })
    const result = await app.startTreatment(settings)
    expect(result).toMatchObject({ ok: true, value: { id: 'fixed-id', wearerId: 'w1' } })
  })

  it('runs every use case on the same repositories', async () => {
    const app = createAlignerContainer(emptyRepositories(), { wearerId: 'w1' })
    await app.startTreatment(settings)
    await app.toggleAligners(now)
    const overview = await app.getOverview()
    expect(overview.treatment?.wearerId).toBe('w1')
    expect(overview.breaks).toHaveLength(1)
    expect(overview.trayChanges.map((change) => change.tray)).toEqual([1])
  })

  it('records a tray change when the next tray starts', async () => {
    const app = createAlignerContainer(emptyRepositories(), { wearerId: 'w1' })
    await app.startTreatment(settings)
    await app.startNextTray(now)
    const overview = await app.getOverview()
    expect(overview.trayChanges.map((change) => change.tray)).toEqual([1, 2])
  })

  it('makes a fresh id for each new row when none is given', async () => {
    const app = createAlignerContainer(emptyRepositories(), { wearerId: 'w1' })
    await app.startTreatment(settings)
    const first = await app.toggleAligners(now)
    await app.toggleAligners(now)
    const second = await app.toggleAligners(now)
    expect(first.ok && second.ok && first.value.id !== second.value.id).toBe(true)
  })
})

describe('createMockAlignerContainer', () => {
  it('starts from the sample treatment', async () => {
    const overview = await createMockAlignerContainer('sample', now).getOverview()
    expect(overview.treatment?.currentTray).toBe(10)
    expect(overview.trayChanges).toHaveLength(10)
    expect(overview.checkins.length).toBeGreaterThan(0)
  })

  it('starts empty, so setup shows', async () => {
    const app = createMockAlignerContainer('empty', now)
    expect(await app.getOverview()).toEqual({
      treatment: null,
      breaks: [],
      trayChanges: [],
      checkins: [],
      photoUrls: {},
    })
    expect(await app.getSharedOverview()).toBeNull()
  })

  it("starts with no treatment of your own and someone else's sample to view", async () => {
    const app = createMockAlignerContainer('shared', now)
    expect((await app.getOverview()).treatment).toBeNull()
    const shared = await app.getSharedOverview()
    expect(shared?.wearerName).toBe('Alex')
    expect(shared?.overview.treatment?.currentTray).toBe(10)
    expect(shared?.overview.checkins.length).toBeGreaterThan(0)
    expect(Object.keys(shared?.overview.photoUrls ?? {}).length).toBeGreaterThan(0)
  })

  it('has nobody else to view while you have the sample treatment', async () => {
    expect(await createMockAlignerContainer('sample', now).getSharedOverview()).toBeNull()
  })
})

describe('createSupabaseAlignerContainer', () => {
  it('runs the use cases on the database as the signed-in wearer', async () => {
    const fake = createSupabaseFake({ 'aligner.treatments': { data: null } })
    const app = createSupabaseAlignerContainer({
      client: fake.client,
      householdId: 'h1',
      userId: 'u1',
    })
    const result = await app.startTreatment(settings)
    expect(result).toMatchObject({ ok: true, value: { wearerId: 'u1' } })
    const upsert = fake.queries
      .flatMap((query) => query.calls)
      .find((call) => call.method === 'upsert')
    expect(upsert?.args[0]).toMatchObject({ household_id: 'h1', wearer_id: 'u1' })
    const trayChange = fake.queries.find((query) => query.table === 'tray_changes')
    expect(trayChange?.calls[0]).toMatchObject({ method: 'insert', args: [{ tray: 1 }] })
  })

  it("reads another wearer's treatment, never the signed-in wearer's own", async () => {
    const fake = createSupabaseFake({ 'aligner.treatments': { data: null } })
    const app = createSupabaseAlignerContainer({
      client: fake.client,
      householdId: 'h1',
      userId: 'u1',
    })
    expect(await app.getSharedOverview()).toBeNull()
    expect(fake.queries[0]?.calls).toContainEqual({ method: 'neq', args: ['wearer_id', 'u1'] })
  })
})
