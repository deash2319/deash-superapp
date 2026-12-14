import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { argsOf, createSupabaseFake, type FakeAnswer } from '../../../../test/supabase-fake'
import type { PhotoCheckin } from '../domain/aligner-photo-checkin.entity'
import { toPhotoCheckinRow } from './aligner.mappers'
import { createSupabasePhotoCheckinRepository } from './aligner-photo-checkin.supabase-repository'

const checkin: PhotoCheckin = {
  id: 'c1',
  treatmentId: 't1',
  takenOn: '2026-12-13',
  note: null,
  photos: { left: 't1/c1/left-a.jpg', front: null, right: null },
}

const setup = (answer: FakeAnswer = {}) => {
  const fake = createSupabaseFake({ 'aligner.photo_checkins': answer })
  const repository = createSupabasePhotoCheckinRepository({
    client: fake.client,
    householdId: 'h1',
    userId: 'u1',
  })
  return { fake, repository }
}

describe('Supabase photo check-in repository', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-12-14T05:00:00.000Z') })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("lists a treatment's live check-ins with the app's own photo paths", async () => {
    const { fake, repository } = setup({ data: [toPhotoCheckinRow(checkin, 'h1')] })
    expect(await repository.listForTreatment('t1')).toEqual([checkin])
    const calls = fake.queries[0]?.calls
    expect(calls).toContainEqual({ method: 'eq', args: ['treatment_id', 't1'] })
    expect(calls).toContainEqual({ method: 'eq', args: ['is_deleted', false] })
  })

  it('finds one live check-in by id, or null', async () => {
    const row = toPhotoCheckinRow(checkin, 'h1')
    expect(await setup({ data: row }).repository.findById('c1')).toEqual(checkin)
    expect(await setup({ data: null }).repository.findById('gone')).toBeNull()
  })

  it('saves by upserting, with photo paths inside the household folder', async () => {
    const { fake, repository } = setup()
    await repository.save(checkin)
    expect(argsOf(fake.queries[0], 'upsert')).toEqual([
      expect.objectContaining({ left_path: 'h1/t1/c1/left-a.jpg' }),
    ])
  })

  it('soft deletes: marks the row instead of removing it', async () => {
    const { fake, repository } = setup()
    await repository.softDelete('c1')
    expect(argsOf(fake.queries[0], 'update')).toEqual([
      { is_deleted: true, deleted_at: '2026-12-14T05:00:00.000Z', deleted_by: 'u1' },
    ])
    expect(fake.queries[0]?.calls.map((call) => call.method)).not.toContain('delete')
  })

  it('throws when the database fails', async () => {
    const { repository } = setup({ error: { message: 'down' } })
    await expect(repository.listForTreatment('t1')).rejects.toThrow('list check-ins failed')
    await expect(repository.findById('c1')).rejects.toThrow('find check-in failed')
    await expect(repository.save(checkin)).rejects.toThrow('save check-in failed')
    await expect(repository.softDelete('c1')).rejects.toThrow('delete check-in failed')
  })
})
