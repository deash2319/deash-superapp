import { describe, expect, it } from 'vitest'
import { createSupabaseSeenRepository } from './calendar-seen.supabase-repository'
import {
  argsOf,
  createCalendarSupabaseFake,
  didCall,
  eqFilters,
  type FakeCall,
} from './calendar-supabase.fake'

const isInsert = (calls: FakeCall[]) => calls.some((call) => call.method === 'insert')

const setUp = (
  alreadySeen: string[],
  insertError: { code?: string; message?: string } | null = null,
) => {
  const fake = createCalendarSupabaseFake({
    'calendar.event_seen': (calls) =>
      isInsert(calls)
        ? { error: insertError }
        : { data: alreadySeen.map((id) => ({ event_id: id })) },
  })
  const seen = createSupabaseSeenRepository({
    client: fake.client,
    householdId: 'h1',
    userId: 'u1',
  })
  return { ...fake, seen }
}

describe('seen events in Supabase', () => {
  it('lists the events this person has acknowledged', async () => {
    const { seen, queries } = setUp(['e1'])
    await expect(seen.listSeenEventIds()).resolves.toEqual(['e1'])
    expect(eqFilters(queries[0])).toEqual({ household_id: 'h1', user_id: 'u1', is_deleted: false })
  })

  it('marks only events not seen yet, once each', async () => {
    const { seen, queries } = setUp(['e1'])
    await seen.markSeen(['e1', 'e2', 'e2'])
    const insert = queries.find((query) => didCall(query, 'insert'))
    expect(argsOf(insert, 'insert')).toEqual([
      [{ household_id: 'h1', event_id: 'e2', user_id: 'u1' }],
    ])
  })

  it('writes nothing when everything is already seen', async () => {
    const { seen, queries } = setUp(['e1'])
    await seen.markSeen(['e1'])
    expect(queries.some((query) => didCall(query, 'insert'))).toBe(false)
  })

  it('lets a mark from another tab stand, but throws on other failures', async () => {
    await expect(setUp([], { code: '23505' }).seen.markSeen(['e1'])).resolves.toBeUndefined()
    await expect(setUp([], { message: 'denied' }).seen.markSeen(['e1'])).rejects.toThrow(
      'mark seen',
    )
  })

  it('throws when the list cannot be read', async () => {
    const fake = createCalendarSupabaseFake({ 'calendar.event_seen': { error: { message: 'x' } } })
    const seen = createSupabaseSeenRepository({
      client: fake.client,
      householdId: 'h1',
      userId: 'u1',
    })
    await expect(seen.listSeenEventIds()).rejects.toThrow('list seen events')
  })
})
