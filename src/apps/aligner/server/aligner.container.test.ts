import { describe, expect, it } from 'vitest'
import { createMemoryOutBreakRepository } from '../application/aligner-out-break.memory-repository'
import { createMemoryPhotoCheckinRepository } from '../application/aligner-photo-checkin.memory-repository'
import { createMemoryPhotoRepository } from '../application/aligner-photo.memory-repository'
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
    expect(overview.checkins.length).toBeGreaterThan(0)
  })

  it('starts empty, so setup shows', async () => {
    const overview = await createMockAlignerContainer('empty', now).getOverview()
    expect(overview).toEqual({ treatment: null, breaks: [], checkins: [], photoUrls: {} })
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
  })
})
