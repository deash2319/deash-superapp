import { describe, expect, it } from 'vitest'
import { argsOf, createSupabaseFake, type FakeAnswer } from '../../../../test/supabase-fake'
import type { Treatment } from '../domain/aligner-treatment.entity'
import { toTreatmentRow } from './aligner.mappers'
import { createSupabaseTreatmentRepository } from './aligner-treatment.supabase-repository'

const treatment: Treatment = {
  id: 't1',
  wearerId: 'u1',
  startedAt: new Date('2026-10-01T01:00:00.000Z'),
  trayStartedAt: new Date('2026-12-09T13:00:00.000Z'),
  totalTrays: 23,
  currentTray: 10,
  daysPerTray: 7,
  extraDays: 0,
  goalHours: 22,
}

const setup = (answer: FakeAnswer = {}) => {
  const fake = createSupabaseFake({ 'aligner.treatments': answer })
  const repository = createSupabaseTreatmentRepository({
    client: fake.client,
    householdId: 'h1',
    userId: 'u1',
  })
  return { fake, repository }
}

describe('Supabase treatment repository', () => {
  it("finds the signed-in wearer's live treatment", async () => {
    const { fake, repository } = setup({ data: toTreatmentRow(treatment, 'h1') })
    expect(await repository.findCurrent()).toEqual(treatment)
    const calls = fake.queries[0]?.calls
    expect(calls).toContainEqual({ method: 'eq', args: ['household_id', 'h1'] })
    expect(calls).toContainEqual({ method: 'eq', args: ['wearer_id', 'u1'] })
    expect(calls).toContainEqual({ method: 'eq', args: ['is_deleted', false] })
  })

  it('returns null before setup', async () => {
    const { repository } = setup({ data: null })
    expect(await repository.findCurrent()).toBeNull()
  })

  it('saves by upserting the row with the household', async () => {
    const { fake, repository } = setup()
    await repository.save(treatment)
    expect(argsOf(fake.queries[0], 'upsert')).toEqual([toTreatmentRow(treatment, 'h1')])
  })

  it('throws when the database fails', async () => {
    const { repository } = setup({ error: { message: 'denied' } })
    await expect(repository.findCurrent()).rejects.toThrow('find treatment failed: denied')
    await expect(repository.save(treatment)).rejects.toThrow('save treatment failed: denied')
  })
})
