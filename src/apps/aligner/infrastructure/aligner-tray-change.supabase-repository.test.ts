import { describe, expect, it } from 'vitest'
import { argsOf, createSupabaseFake, type FakeAnswer } from '../../../../test/supabase-fake'
import type { TrayChange } from '../domain/aligner-tray-change.entity'
import { toTrayChangeRow } from './aligner.mappers'
import { createSupabaseTrayChangeRepository } from './aligner-tray-change.supabase-repository'

const change: TrayChange = {
  id: 'c1',
  treatmentId: 't1',
  tray: 2,
  startedAt: new Date('2026-12-14T04:40:00.000Z'),
}

const setup = (answer: FakeAnswer = {}) => {
  const fake = createSupabaseFake({ 'aligner.tray_changes': answer })
  const repository = createSupabaseTrayChangeRepository({
    client: fake.client,
    householdId: 'h1',
    userId: 'u1',
  })
  return { fake, repository }
}

describe('Supabase tray change repository', () => {
  it("lists a treatment's live changes, oldest first", async () => {
    const { fake, repository } = setup({ data: [toTrayChangeRow(change, 'h1')] })
    expect(await repository.listForTreatment('t1')).toEqual([change])
    const calls = fake.queries[0]?.calls
    expect(calls).toContainEqual({ method: 'eq', args: ['treatment_id', 't1'] })
    expect(calls).toContainEqual({ method: 'eq', args: ['is_deleted', false] })
    expect(argsOf(fake.queries[0], 'order')).toEqual(['started_at'])
  })

  it('adds a change by inserting it', async () => {
    const { fake, repository } = setup()
    await repository.add(change)
    expect(argsOf(fake.queries[0], 'insert')).toEqual([toTrayChangeRow(change, 'h1')])
  })

  it('throws when the database fails', async () => {
    const { repository } = setup({ error: { message: 'down' } })
    await expect(repository.listForTreatment('t1')).rejects.toThrow('list tray changes failed')
    await expect(repository.add(change)).rejects.toThrow('add tray change failed')
  })
})
