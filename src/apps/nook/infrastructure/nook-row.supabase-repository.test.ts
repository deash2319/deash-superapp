import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { argsOf, createSupabaseFake, type FakeAnswer } from '../../../../test/supabase-fake'
import type { Goal } from '../domain/nook-goal.entity'
import { GOAL_ROWS } from './nook.mappers'
import {
  createSupabaseRowRepository,
  PAGE_SIZE,
  throwIfFailed,
} from './nook-row.supabase-repository'

const GOAL: Goal = { id: 'g1', ownerId: 'u1', year: 2027, books: 15 }

const build = (answer?: FakeAnswer) => {
  const fake = createSupabaseFake(answer ? { 'nook.goals': answer } : {})
  const context = { client: fake.client, householdId: 'h1', userId: 'u1' }
  return { rows: createSupabaseRowRepository(context, GOAL_ROWS), queries: fake.queries }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2030-01-15T01:00:00.000Z'))
})
afterEach(() => vi.useRealTimers())

describe('createSupabaseRowRepository', () => {
  it('lists the household’s live rows, page after page', async () => {
    const full = Array.from({ length: PAGE_SIZE }, () => GOAL_ROWS.fromRow(GOAL))
    const { rows, queries } = build((calls) => {
      const from = calls.find((call) => call.method === 'range')?.args[0]
      return { data: from === 0 ? full : [GOAL_ROWS.fromRow(GOAL)] }
    })
    expect(await rows.list()).toHaveLength(PAGE_SIZE + 1)
    expect(queries).toHaveLength(2)
    expect(queries[0]?.calls).toContainEqual({ method: 'eq', args: ['is_deleted', false] })
    expect(queries[0]?.calls).toContainEqual({ method: 'eq', args: ['household_id', 'h1'] })
    expect(argsOf(queries[1], 'range')).toEqual([PAGE_SIZE, 2 * PAGE_SIZE - 1])
  })

  it('finds one row, or null', async () => {
    expect(await build({ data: GOAL_ROWS.fromRow(GOAL) }).rows.findById('g1')).toEqual(GOAL)
    expect(await build().rows.findById('g9')).toBeNull()
  })

  it('adds or replaces a row in the household', async () => {
    const { rows, queries } = build()
    await rows.save(GOAL)
    expect(argsOf(queries[0], 'upsert')).toEqual([
      { ...GOAL_ROWS.fromRow(GOAL), household_id: 'h1' },
      { onConflict: 'id' },
    ])
  })

  it('only marks a row deleted, and can bring it back', async () => {
    const { rows, queries } = build({ data: [{ id: 'g1' }] })
    await rows.softDelete('g1')
    expect(argsOf(queries[0], 'update')).toEqual([
      { is_deleted: true, deleted_at: '2030-01-15T01:00:00.000Z', deleted_by: 'u1' },
    ])
    expect(await rows.restore('g1')).toBe(true)
    expect(argsOf(queries[1], 'update')).toEqual([
      { is_deleted: false, deleted_at: null, deleted_by: null },
    ])
    expect(await build({ data: [] }).rows.restore('g1')).toBe(false)
  })

  it('throws when the database refuses', async () => {
    const refused = build({ error: { message: 'permission denied' } })
    await expect(refused.rows.list()).rejects.toThrow('nook database error: permission denied')
    await expect(refused.rows.save(GOAL)).rejects.toThrow('permission denied')
    expect(() => throwIfFailed({ message: '', code: '42501' })).toThrow('42501')
  })
})
