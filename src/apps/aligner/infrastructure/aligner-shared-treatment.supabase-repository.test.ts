import { describe, expect, it } from 'vitest'
import { createSupabaseFake, type FakeAnswer } from '../../../../test/supabase-fake'
import type { Treatment } from '../domain/aligner-treatment.entity'
import { toTreatmentRow } from './aligner.mappers'
import { createSupabaseSharedTreatmentRepository } from './aligner-shared-treatment.supabase-repository'

const treatment: Treatment = {
  id: 't2',
  wearerId: 'u2',
  startedAt: new Date('2026-10-01T01:00:00.000Z'),
  trayStartedAt: new Date('2026-12-09T13:00:00.000Z'),
  totalTrays: 23,
  currentTray: 10,
  daysPerTray: 7,
  extraDays: 0,
  goalHours: 22,
}

const setup = (treatments: FakeAnswer, profiles: FakeAnswer = {}) => {
  const fake = createSupabaseFake({ 'aligner.treatments': treatments, 'core.profiles': profiles })
  const repository = createSupabaseSharedTreatmentRepository({
    client: fake.client,
    householdId: 'h1',
    userId: 'u1',
  })
  return { fake, repository }
}

describe('Supabase shared treatment repository', () => {
  it("finds another household member's live treatment, with their name", async () => {
    const { fake, repository } = setup(
      { data: toTreatmentRow(treatment, 'h1') },
      { data: { display_name: 'Alex' } },
    )
    expect(await repository.findShared()).toEqual({ treatment, wearerName: 'Alex' })
    const calls = fake.queries[0]?.calls
    expect(calls).toContainEqual({ method: 'eq', args: ['household_id', 'h1'] })
    expect(calls).toContainEqual({ method: 'neq', args: ['wearer_id', 'u1'] })
    expect(calls).toContainEqual({ method: 'eq', args: ['is_deleted', false] })
    expect(fake.queries[1]?.calls).toContainEqual({ method: 'eq', args: ['id', 'u2'] })
  })

  it('returns null when nobody else has a treatment', async () => {
    const { fake, repository } = setup({ data: null })
    expect(await repository.findShared()).toBeNull()
    expect(fake.queries).toHaveLength(1)
  })

  it('keeps the name empty when the wearer has no profile name', async () => {
    const { repository } = setup({ data: toTreatmentRow(treatment, 'h1') }, { data: null })
    expect(await repository.findShared()).toEqual({ treatment, wearerName: null })
  })

  it('throws when the database fails', async () => {
    await expect(setup({ error: { message: 'denied' } }).repository.findShared()).rejects.toThrow(
      'find shared treatment failed: denied',
    )
    await expect(
      setup(
        { data: toTreatmentRow(treatment, 'h1') },
        { error: { message: 'gone' } },
      ).repository.findShared(),
    ).rejects.toThrow('find wearer name failed: gone')
  })
})
