import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { argsOf, createSupabaseFake, type FakeAnswer } from '../../../../test/supabase-fake'
import type { PhotoComparison } from '../domain/aligner-photo-comparison.entity'
import { toPhotoComparisonRow } from './aligner.mappers'
import { createSupabasePhotoComparisonRepository } from './aligner-photo-comparison.supabase-repository'

const comparison: PhotoComparison = {
  id: 'p1',
  treatmentId: 't1',
  earlierCheckinId: 'c1',
  laterCheckinId: 'c2',
  reading: {
    summary: 'Straighter.',
    overall: 'more-aligned',
    alignment: [],
    angles: [],
    photoNotes: [],
  },
  createdAt: new Date('2026-12-14T04:00:00.000Z'),
}

const setup = (answer: FakeAnswer = {}) => {
  const fake = createSupabaseFake({ 'aligner.photo_comparisons': answer })
  const repository = createSupabasePhotoComparisonRepository({
    client: fake.client,
    householdId: 'h1',
    userId: 'u1',
  })
  return { fake, repository }
}

describe('Supabase photo comparison repository', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-12-14T05:00:00.000Z') })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('finds the live comparison of a pair in either order', async () => {
    const { fake, repository } = setup({ data: toPhotoComparisonRow(comparison, 'h1') })
    expect(await repository.findForPair('c2', 'c1')).toEqual(comparison)
    const calls = fake.queries[0]?.calls
    expect(calls).toContainEqual({ method: 'in', args: ['earlier_checkin_id', ['c2', 'c1']] })
    expect(calls).toContainEqual({ method: 'in', args: ['later_checkin_id', ['c2', 'c1']] })
    expect(calls).toContainEqual({ method: 'eq', args: ['is_deleted', false] })
  })

  it('gives null when the pair has no comparison', async () => {
    expect(await setup({ data: null }).repository.findForPair('c1', 'c2')).toBeNull()
  })

  it('saves a new row in the household', async () => {
    const { fake, repository } = setup()
    await repository.save(comparison)
    expect(argsOf(fake.queries[0], 'insert')).toEqual([
      expect.objectContaining({
        household_id: 'h1',
        earlier_checkin_id: 'c1',
        reading: comparison.reading,
      }),
    ])
  })

  it('soft deletes: marks the row instead of removing it', async () => {
    const { fake, repository } = setup()
    await repository.softDelete('p1')
    expect(argsOf(fake.queries[0], 'update')).toEqual([
      { is_deleted: true, deleted_at: '2026-12-14T05:00:00.000Z', deleted_by: 'u1' },
    ])
    expect(fake.queries[0]?.calls).toContainEqual({ method: 'eq', args: ['id', 'p1'] })
  })

  it('throws when the database fails', async () => {
    const { repository } = setup({ error: { message: 'down' } })
    await expect(repository.findForPair('c1', 'c2')).rejects.toThrow('find comparison failed: down')
    await expect(repository.save(comparison)).rejects.toThrow('save comparison failed: down')
    await expect(repository.softDelete('p1')).rejects.toThrow('delete comparison failed: down')
  })
})
