import { describe, expect, it } from 'vitest'
import { argsOf, createSupabaseFake, type FakeAnswer } from '../../../../test/supabase-fake'
import {
  createSupabaseReminderRepository,
  REMINDER_COLUMNS,
  toReminderBreak,
} from './aligner-reminder.supabase-repository'

const at = new Date('2026-12-14T10:00:00.000Z')
const since = new Date('2026-12-14T07:00:00.000Z')
const row = {
  id: 'b1',
  started_at: '2026-12-14T09:25:00.000Z',
  reminded_30_at: null,
  reminded_60_at: null,
  treatments: { wearer_id: 'ashleigh' },
}

const setup = (answer: FakeAnswer = {}) => {
  const fake = createSupabaseFake({ 'aligner.out_breaks': answer })
  return { fake, repository: createSupabaseReminderRepository(fake.client) }
}

describe('toReminderBreak', () => {
  it('reads a row with its wearer', () => {
    expect(toReminderBreak({ ...row, reminded_30_at: '2026-12-14T09:55:00.000Z' })).toEqual({
      id: 'b1',
      wearerId: 'ashleigh',
      startedAt: new Date('2026-12-14T09:25:00.000Z'),
      reminded30At: new Date('2026-12-14T09:55:00.000Z'),
      reminded60At: null,
    })
  })

  it('fails loudly on a row without a wearer', () => {
    expect(() => toReminderBreak({ ...row, treatments: null })).toThrow()
  })
})

describe('Supabase reminder repository', () => {
  it('lists open, live breaks since the cutoff, with their wearer', async () => {
    const { fake, repository } = setup({ data: [row] })
    expect(await repository.listOpen(since)).toEqual([toReminderBreak(row)])
    const query = fake.queries[0]
    expect(query?.schema).toBe('aligner')
    expect(argsOf(query, 'select')).toEqual([REMINDER_COLUMNS])
    expect(query?.calls).toContainEqual({ method: 'is', args: ['ended_at', null] })
    expect(query?.calls).toContainEqual({ method: 'is', args: ['reminded_60_at', null] })
    expect(query?.calls).toContainEqual({ method: 'eq', args: ['is_deleted', false] })
    expect(query?.calls).toContainEqual({ method: 'eq', args: ['treatments.is_deleted', false] })
    expect(argsOf(query, 'gt')).toEqual(['started_at', since.toISOString()])
  })

  it('lists nothing when there is no data', async () => {
    expect(await setup({ data: null }).repository.listOpen(since)).toEqual([])
  })

  it('claims a reminder only while its mark is empty', async () => {
    const { fake, repository } = setup({ data: [{ id: 'b1' }] })
    expect(await repository.claim('b1', 30, at)).toBe(true)
    const query = fake.queries[0]
    expect(argsOf(query, 'update')).toEqual([{ reminded_30_at: at.toISOString() }])
    expect(query?.calls).toContainEqual({ method: 'eq', args: ['id', 'b1'] })
    expect(query?.calls).toContainEqual({ method: 'is', args: ['reminded_30_at', null] })
    expect(query?.calls).toContainEqual({ method: 'is', args: ['reminded_60_at', null] })
    expect(query?.calls).toContainEqual({ method: 'is', args: ['ended_at', null] })
    expect(argsOf(query, 'select')).toEqual(['id'])
  })

  it('marks the 60-minute reminder in its own column', async () => {
    const { fake, repository } = setup({ data: [{ id: 'b1' }] })
    await repository.claim('b1', 60, at)
    expect(argsOf(fake.queries[0], 'update')).toEqual([{ reminded_60_at: at.toISOString() }])
  })

  it('reports false when another run already claimed it', async () => {
    expect(await setup({ data: [] }).repository.claim('b1', 30, at)).toBe(false)
    expect(await setup({ data: null }).repository.claim('b1', 60, at)).toBe(false)
  })

  it('throws on a database error', async () => {
    const failing = setup({ error: { message: 'boom' } }).repository
    await expect(failing.listOpen(since)).rejects.toThrow('boom')
    await expect(failing.claim('b1', 30, at)).rejects.toThrow('boom')
  })
})
