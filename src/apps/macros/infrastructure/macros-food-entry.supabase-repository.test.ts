import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import type { FoodEntry } from '../domain/macros-food-entry.entity'
import {
  createSupabaseFoodEntryRepository,
  ENTRIES_PAGE_SIZE,
  throwIfFailed,
} from './macros-food-entry.supabase-repository'
import { fromFoodEntry } from './macros.mappers'

type Step = [method: string, args: unknown[]]
type Call = { table: string; steps: Step[] }
type Reply = { data: unknown; error: { message: string; code?: string } | null }

const METHODS = [
  'select',
  'eq',
  'gte',
  'in',
  'update',
  'upsert',
  'insert',
  'limit',
  'maybeSingle',
  'order',
  'range',
]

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

const ENTRY: FoodEntry = {
  id: 'c0ffee00-0000-4000-8000-000000000001',
  personId: 'p1',
  eatenOn: '2026-12-14',
  eatenAt: new Date('2026-12-14T05:30:00.000Z'),
  meal: 'lunch',
  name: 'Chicken rice',
  eatenPercent: null,
  nutrition: { calories: 610, proteinG: 30, carbsG: 72, fatG: 22 },
  estimateSource: 'manual',
  aiConfidence: null,
  note: null,
  photoPath: null,
  photoUrl: null,
}

const build = (...replies: Reply[]) => {
  const fake = fakeSupabase(...replies)
  const repository = createSupabaseFoodEntryRepository({
    client: fake.client,
    householdId: 'h1',
    userId: 'u1',
  })
  return { repository, calls: fake.calls }
}

const FAILED: Reply = { data: null, error: { message: 'permission denied' } }

describe('createSupabaseFoodEntryRepository', () => {
  it("lists one person's foods since a day, skipping deleted ones", async () => {
    const { repository, calls } = build({ data: [fromFoodEntry(ENTRY)], error: null })
    expect(await repository.listForPerson('p1', '2026-12-01')).toEqual([ENTRY])
    expect(calls[0]?.table).toBe('macros.food_entries')
    expect(calls[0]?.steps).toEqual(
      expect.arrayContaining([
        ['eq', ['household_id', 'h1']],
        ['eq', ['person_id', 'p1']],
        ['eq', ['is_deleted', false]],
        ['gte', ['eaten_on', '2026-12-01']],
      ]),
    )
  })

  it('reads on when a page comes back full', async () => {
    const row = fromFoodEntry(ENTRY)
    const { repository, calls } = build(
      { data: Array(ENTRIES_PAGE_SIZE).fill(row), error: null },
      { data: [row], error: null },
    )
    expect(await repository.listForPerson('p1', '2026-01-01')).toHaveLength(ENTRIES_PAGE_SIZE + 1)
    expect(calls).toHaveLength(2)
  })

  it('finds one food by id, or nothing', async () => {
    const { repository } = build(
      { data: fromFoodEntry(ENTRY), error: null },
      { data: null, error: null },
    )
    expect(await repository.findById(ENTRY.id)).toEqual(ENTRY)
    expect(await repository.findById(ENTRY.id)).toBeNull()
  })

  it('adds or replaces a food in the household with one upsert', async () => {
    const { repository, calls } = build()
    await repository.save(ENTRY)
    expect(calls[0]?.steps).toEqual([
      ['upsert', [{ ...fromFoodEntry(ENTRY), household_id: 'h1' }, { onConflict: 'id' }]],
    ])
  })

  it('only marks a food deleted, saying who did it', async () => {
    const { repository, calls } = build()
    await repository.softDelete(ENTRY.id)
    const [method, args] = calls[0]?.steps[0] ?? []
    expect(method).toBe('update')
    expect(args?.[0]).toMatchObject({ is_deleted: true, deleted_by: 'u1' })
    expect(calls[0]?.steps.map(([step]) => step)).not.toContain('delete')
  })

  it('brings back a deleted food, and says when there was none to bring back', async () => {
    const { repository, calls } = build(
      { data: [{ id: ENTRY.id }], error: null },
      { data: [], error: null },
    )
    expect(await repository.restore(ENTRY.id)).toBe(true)
    expect(calls[0]?.steps[0]).toEqual([
      'update',
      [{ is_deleted: false, deleted_at: null, deleted_by: null }],
    ])
    expect(await repository.restore(ENTRY.id)).toBe(false)
  })

  it('throws when the database refuses', async () => {
    await expect(build(FAILED).repository.listForPerson('p1', '2026-12-01')).rejects.toThrow(
      'permission denied',
    )
    await expect(build(FAILED).repository.save(ENTRY)).rejects.toThrow()
    await expect(build(FAILED).repository.softDelete(ENTRY.id)).rejects.toThrow()
  })
})

describe('throwIfFailed', () => {
  it('lets a query without an error through', () => {
    expect(() => throwIfFailed(null)).not.toThrow()
  })

  it('names the code when there is no message', () => {
    expect(() => throwIfFailed({ message: '', code: '42501' })).toThrow('42501')
  })
})
