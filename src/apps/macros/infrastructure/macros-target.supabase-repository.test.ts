import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { createSupabaseTargetRepository } from './macros-target.supabase-repository'

type Step = [method: string, args: unknown[]]
type Call = { table: string; steps: Step[] }
type Reply = { data: unknown; error: { message: string; code?: string } | null }

const METHODS = ['select', 'eq', 'gte', 'in', 'update', 'upsert', 'insert', 'limit', 'maybeSingle']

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

const TARGETS = { personId: 'u1', calories: 1900, proteinG: 140, carbsG: 200, fatG: 60 }
const ROW = { person_id: 'u1', calories: 1900, protein_g: '140.0', carbs_g: 200, fat_g: 60 }

const build = (...replies: Reply[]) => {
  const fake = fakeSupabase(...replies)
  const repository = createSupabaseTargetRepository({
    client: fake.client,
    householdId: 'h1',
    userId: 'u1',
  })
  return { repository, calls: fake.calls }
}

describe('createSupabaseTargetRepository', () => {
  it("reads the person's live targets, or nothing", async () => {
    const { repository, calls } = build({ data: ROW, error: null }, { data: null, error: null })
    expect(await repository.findForPerson('u1')).toEqual(TARGETS)
    expect(calls[0]?.table).toBe('macros.targets')
    expect(calls[0]?.steps).toContainEqual(['eq', ['is_deleted', false]])
    expect(await repository.findForPerson('u1')).toBeNull()
  })

  it('marks the old targets deleted, then adds the new ones', async () => {
    const { repository, calls } = build({ data: [{ id: 'old' }], error: null })
    await repository.save(TARGETS)
    expect(calls[0]?.steps[0]?.[0]).toBe('update')
    expect(calls[0]?.steps[0]?.[1][0]).toMatchObject({ is_deleted: true, deleted_by: 'u1' })
    expect(calls[1]?.steps).toEqual([
      [
        'insert',
        [
          {
            person_id: 'u1',
            calories: 1900,
            protein_g: 140,
            carbs_g: 200,
            fat_g: 60,
            household_id: 'h1',
          },
        ],
      ],
    ])
  })

  it('puts the old targets back when the new ones cannot be saved', async () => {
    const { repository, calls } = build(
      { data: [{ id: 'old' }], error: null },
      { data: null, error: { message: 'check violation' } },
    )
    await expect(repository.save(TARGETS)).rejects.toThrow('check violation')
    expect(calls[2]?.steps).toEqual([
      ['update', [{ is_deleted: false, deleted_at: null, deleted_by: null }]],
      ['in', ['id', ['old']]],
    ])
  })

  it('stops before adding anything when the old targets cannot be marked', async () => {
    const { repository, calls } = build({ data: null, error: { message: 'offline' } })
    await expect(repository.save(TARGETS)).rejects.toThrow('offline')
    expect(calls).toHaveLength(1)
  })
})
