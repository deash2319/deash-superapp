import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { argsOf, createSupabaseFake, type FakeAnswer } from '../../../../test/supabase-fake'
import type { OutBreak } from '../domain/aligner-out-break.entity'
import { toOutBreakRow } from './aligner.mappers'
import { createSupabaseOutBreakRepository } from './aligner-out-break.supabase-repository'

const outBreak: OutBreak = {
  id: 'b1',
  treatmentId: 't1',
  startedAt: new Date('2026-12-14T04:00:00.000Z'),
  endedAt: null,
}

const setup = (answer: FakeAnswer = {}) => {
  const fake = createSupabaseFake({ 'aligner.out_breaks': answer })
  const repository = createSupabaseOutBreakRepository({
    client: fake.client,
    householdId: 'h1',
    userId: 'u1',
  })
  return { fake, repository }
}

describe('Supabase out break repository', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-12-14T05:00:00.000Z') })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("lists a treatment's live breaks, oldest first", async () => {
    const { fake, repository } = setup({ data: [toOutBreakRow(outBreak, 'h1')] })
    expect(await repository.listForTreatment('t1')).toEqual([outBreak])
    const calls = fake.queries[0]?.calls
    expect(calls).toContainEqual({ method: 'eq', args: ['treatment_id', 't1'] })
    expect(calls).toContainEqual({ method: 'eq', args: ['is_deleted', false] })
    expect(argsOf(fake.queries[0], 'order')).toEqual(['started_at'])
  })

  it('finds one live break by id, or null', async () => {
    expect(await setup({ data: toOutBreakRow(outBreak, 'h1') }).repository.findById('b1')).toEqual(
      outBreak,
    )
    expect(await setup({ data: null }).repository.findById('gone')).toBeNull()
  })

  it('saves by upserting', async () => {
    const { fake, repository } = setup()
    await repository.save(outBreak)
    expect(argsOf(fake.queries[0], 'upsert')).toEqual([toOutBreakRow(outBreak, 'h1')])
  })

  it('soft deletes: marks the row instead of removing it', async () => {
    const { fake, repository } = setup()
    await repository.softDelete('b1')
    const query = fake.queries[0]
    expect(argsOf(query, 'update')).toEqual([
      { is_deleted: true, deleted_at: '2026-12-14T05:00:00.000Z', deleted_by: 'u1' },
    ])
    expect(argsOf(query, 'eq')).toEqual(['id', 'b1'])
    expect(query?.calls.map((call) => call.method)).not.toContain('delete')
  })

  it('throws when the database fails', async () => {
    const { repository } = setup({ error: { message: 'down' } })
    await expect(repository.listForTreatment('t1')).rejects.toThrow('list breaks failed')
    await expect(repository.findById('b1')).rejects.toThrow('find break failed')
    await expect(repository.save(outBreak)).rejects.toThrow('save break failed')
    await expect(repository.softDelete('b1')).rejects.toThrow('delete break failed')
  })
})
