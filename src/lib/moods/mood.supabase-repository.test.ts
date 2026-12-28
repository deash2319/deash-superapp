import { describe, expect, it } from 'vitest'
import { argsOf, createSupabaseFake, type FakeAnswer } from '../../../test/supabase-fake'
import { createSupabaseMoodRepository } from './mood.supabase-repository'

const DAY = '2026-12-28'
const setup = (answer: FakeAnswer = {}) => {
  const fake = createSupabaseFake({ 'core.moods': answer })
  const moods = createSupabaseMoodRepository({
    client: fake.client,
    householdId: 'h1',
    userId: 'u1',
  })
  return { fake, moods }
}

describe('Supabase mood repository', () => {
  it('lists the household’s live faces for a day', async () => {
    const { fake, moods } = setup({ data: [{ user_id: 'u2', mood: 4 }] })
    expect(await moods.listOn(DAY)).toEqual([{ userId: 'u2', mood: 4 }])
    const calls = fake.queries[0]?.calls
    expect(calls).toContainEqual({ method: 'eq', args: ['mood_on', DAY] })
    expect(calls).toContainEqual({ method: 'eq', args: ['is_deleted', false] })
  })

  it('changes the face already there', async () => {
    const { fake, moods } = setup({ data: [{ id: 'm1' }] })
    await moods.save(DAY, 5)
    expect(fake.queries).toHaveLength(1)
    expect(argsOf(fake.queries[0], 'update')).toEqual([{ mood: 5 }])
    expect(fake.queries[0]?.calls).toContainEqual({ method: 'eq', args: ['user_id', 'u1'] })
  })

  it('adds one when there is none', async () => {
    const { fake, moods } = setup({ data: [] })
    await moods.save(DAY, 2)
    expect(argsOf(fake.queries[1], 'insert')).toEqual([
      { household_id: 'h1', mood_on: DAY, mood: 2 },
    ])
  })

  it('changes the one another device added at the same moment', async () => {
    const { fake, moods } = setup((calls) =>
      calls.some((call) => call.method === 'insert')
        ? { error: { message: 'duplicate key', code: '23505' } as { message: string } }
        : { data: [] },
    )
    await moods.save(DAY, 2)
    expect(argsOf(fake.queries.at(-1), 'update')).toEqual([{ mood: 2 }])
  })

  it('takes a face back by marking it, never by deleting', async () => {
    const { fake, moods } = setup({ data: [{ id: 'm1' }] })
    await moods.remove(DAY)
    expect(argsOf(fake.queries[0], 'update')).toEqual([
      { is_deleted: true, deleted_at: expect.any(String), deleted_by: 'u1' },
    ])
    expect(fake.queries[0]?.calls.some((call) => call.method === 'delete')).toBe(false)
  })

  it('throws when the database says no', async () => {
    await expect(setup({ error: { message: 'down' } }).moods.listOn(DAY)).rejects.toThrow(
      'moods: list failed: down',
    )
  })
})
