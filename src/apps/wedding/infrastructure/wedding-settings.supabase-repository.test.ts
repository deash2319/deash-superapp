import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { createSupabaseSettingsRepository } from './wedding-settings.supabase-repository'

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

const ROW = {
  id: 's1',
  wedding_date: '2030-06-06',
  budget_cents: 800_000,
  default_table_seats: 6,
  dinner_pax_limit: 180,
  reply_by: '2030-03-31',
}
const SETTINGS = {
  weddingDate: '2030-06-06',
  budgetCents: 800_000,
  defaultTableSeats: 6,
  dinnerPaxLimit: 180,
  replyBy: '2030-03-31',
}

const build = (...replies: Reply[]) => {
  const fake = fakeSupabase(...replies)
  const repository = createSupabaseSettingsRepository({
    client: fake.client,
    householdId: 'h1',
    userId: 'u1',
  })
  return { repository, calls: fake.calls }
}

describe('createSupabaseSettingsRepository', () => {
  it('reads the live row, or null before the first save', async () => {
    const { repository, calls } = build({ data: ROW, error: null })
    expect(await repository.find()).toEqual(SETTINGS)
    expect(calls[0]).toEqual({
      table: 'wedding.settings',
      steps: [
        [
          'select',
          ['id, wedding_date, budget_cents, default_table_seats, dinner_pax_limit, reply_by'],
        ],
        ['eq', ['household_id', 'h1']],
        ['eq', ['is_deleted', false]],
        ['maybeSingle', []],
      ],
    })
    expect(await build({ data: null, error: null }).repository.find()).toBeNull()
  })

  it('adds the row on the first save', async () => {
    const { repository, calls } = build({ data: null, error: null })
    await repository.save({ ...SETTINGS, budgetCents: null })
    expect(calls[1]?.steps).toEqual([
      [
        'insert',
        [
          {
            wedding_date: '2030-06-06',
            budget_cents: null,
            default_table_seats: 6,
            dinner_pax_limit: 180,
            reply_by: '2030-03-31',
            id: expect.any(String),
            household_id: 'h1',
          },
        ],
      ],
    ])
  })

  it('changes the live row after that', async () => {
    const { repository, calls } = build({ data: ROW, error: null })
    await repository.save({ ...SETTINGS, defaultTableSeats: 8 })
    expect(calls[1]?.steps).toEqual([
      [
        'update',
        [
          {
            wedding_date: '2030-06-06',
            budget_cents: 800_000,
            default_table_seats: 8,
            dinner_pax_limit: 180,
            reply_by: '2030-03-31',
          },
        ],
      ],
      ['eq', ['id', 's1']],
    ])
  })

  it('throws when the database refuses', async () => {
    await expect(build(FAILED).repository.find()).rejects.toThrow('permission denied')
    await expect(
      build({ data: ROW, error: null }, FAILED).repository.save(SETTINGS),
    ).rejects.toThrow('permission denied')
  })
})
