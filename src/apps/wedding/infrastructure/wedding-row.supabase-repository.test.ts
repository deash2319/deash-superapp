import type { SupabaseClient } from '@supabase/supabase-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Table } from '../domain/wedding-table.entity'
import { TABLE_ROWS } from './wedding.mappers'
import { createSupabaseRowRepository, throwIfFailed } from './wedding-row.supabase-repository'

type Step = [method: string, args: unknown[]]
type Call = { table: string; steps: Step[] }
type Reply = { data: unknown; error: { message: string; code?: string } | null }

const METHODS = ['select', 'eq', 'order', 'limit', 'maybeSingle', 'upsert', 'insert', 'update']

/**
 * A stand-in for the Supabase client: records each query's steps and answers them in order
 * with the replies given, so the tests can check what would be sent to the database.
 */
const fakeSupabase = (...replies: Reply[]) => {
  const calls: Call[] = []
  const client = {
    schema: (schema: string) => ({
      from: (table: string) => {
        const call: Call = { table: `${schema}.${table}`, steps: [] }
        calls.push(call)
        const query: Record<string, unknown> = {}
        for (const method of METHODS) {
          query[method] = (...args: unknown[]) => {
            call.steps.push([method, args])
            return query
          }
        }
        // Awaiting a Supabase query runs it; here it takes the next reply.
        query.then = (resolve: (reply: Reply) => unknown) =>
          resolve(replies.shift() ?? { data: null, error: null })
        return query
      },
    }),
  }
  return { client: client as unknown as SupabaseClient, calls }
}

const FAILED: Reply = { data: null, error: { message: 'permission denied' } }

const TABLE: Table = { id: 't1', name: 'Table 1', seats: 6, position: 0 }

const build = (...replies: Reply[]) => {
  const fake = fakeSupabase(...replies)
  const repository = createSupabaseRowRepository(
    { client: fake.client, householdId: 'h1', userId: 'u1' },
    TABLE_ROWS,
  )
  return { repository, calls: fake.calls }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2030-01-15T01:00:00.000Z'))
})
afterEach(() => vi.useRealTimers())

describe('createSupabaseRowRepository', () => {
  it('lists the household rows that are not deleted, oldest first', async () => {
    const { repository, calls } = build({ data: [TABLE_ROWS.fromRow(TABLE)], error: null })
    expect(await repository.list()).toEqual([TABLE])
    expect(calls).toEqual([
      {
        table: 'wedding.tables',
        steps: [
          ['select', [TABLE_ROWS.columns]],
          ['eq', ['household_id', 'h1']],
          ['eq', ['is_deleted', false]],
          ['order', ['created_at']],
          ['order', ['id']],
        ],
      },
    ])
  })

  it('finds one row, or null', async () => {
    const { repository, calls } = build({ data: TABLE_ROWS.fromRow(TABLE), error: null })
    expect(await repository.findById('t1')).toEqual(TABLE)
    expect(calls[0]?.steps).toContainEqual(['eq', ['id', 't1']])
    expect(await build({ data: null, error: null }).repository.findById('t9')).toBeNull()
  })

  it('adds or replaces a row in the household', async () => {
    const { repository, calls } = build()
    await repository.save(TABLE)
    expect(calls[0]?.steps).toEqual([
      ['upsert', [{ ...TABLE_ROWS.fromRow(TABLE), household_id: 'h1' }, { onConflict: 'id' }]],
    ])
  })

  it('only marks a row deleted', async () => {
    const { repository, calls } = build()
    await repository.softDelete('t1')
    expect(calls[0]?.steps).toEqual([
      ['update', [{ is_deleted: true, deleted_at: '2030-01-15T01:00:00.000Z', deleted_by: 'u1' }]],
      ['eq', ['household_id', 'h1']],
      ['eq', ['id', 't1']],
    ])
  })

  it('throws when the database refuses', async () => {
    await expect(build(FAILED).repository.list()).rejects.toThrow('permission denied')
    await expect(build(FAILED).repository.save(TABLE)).rejects.toThrow('wedding database error')
    expect(() => throwIfFailed({ message: '', code: '42501' })).toThrow('42501')
    expect(() => throwIfFailed(null)).not.toThrow()
  })
})
