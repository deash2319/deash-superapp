import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { findHouseholdId } from './macros-household.supabase-repository'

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

describe('findHouseholdId', () => {
  it("finds the person's household among live memberships", async () => {
    const { client, calls } = fakeSupabase({ data: { household_id: 'h1' }, error: null })
    expect(await findHouseholdId(client, 'u1')).toBe('h1')
    expect(calls[0]?.table).toBe('core.household_members')
    expect(calls[0]?.steps).toEqual(
      expect.arrayContaining([
        ['eq', ['user_id', 'u1']],
        ['eq', ['is_deleted', false]],
      ]),
    )
  })

  it('says null when the person is in no household', async () => {
    const { client } = fakeSupabase({ data: null, error: null })
    expect(await findHouseholdId(client, 'u1')).toBeNull()
  })

  it('throws when the database refuses', async () => {
    const { client } = fakeSupabase({ data: null, error: { message: 'offline' } })
    await expect(findHouseholdId(client, 'u1')).rejects.toThrow('offline')
  })
})
