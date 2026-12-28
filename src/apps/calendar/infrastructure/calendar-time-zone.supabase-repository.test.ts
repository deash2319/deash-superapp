import { describe, expect, it } from 'vitest'
import {
  argsOf,
  createCalendarSupabaseFake,
  didCall,
  eqFilters,
  type FakeCall,
} from './calendar-supabase.fake'
import { createSupabaseTimeZoneRepository } from './calendar-time-zone.supabase-repository'

const isInsert = (calls: FakeCall[]) => calls.some(({ method }) => method === 'insert')

const setUp = (hasRow: boolean, insertError: { code?: string; message?: string } | null = null) => {
  const fake = createCalendarSupabaseFake({
    'core.user_app_prefs': (calls) =>
      isInsert(calls) ? { error: insertError } : { data: hasRow ? [{ id: 'p1' }] : [] },
  })
  const zones = createSupabaseTimeZoneRepository({
    client: fake.client,
    householdId: 'h1',
    userId: 'u1',
  })
  return { ...fake, zones }
}

describe('time zone in Supabase', () => {
  it('saves it on the person’s own Calendar row', async () => {
    const { zones, queries } = setUp(true)
    await zones.save('Europe/London')
    expect(queries).toHaveLength(1)
    expect(argsOf(queries[0], 'update')).toEqual([{ time_zone: 'Europe/London' }])
    expect(eqFilters(queries[0])).toEqual({
      household_id: 'h1',
      user_id: 'u1',
      app_slug: 'calendar',
      is_deleted: false,
    })
  })

  it('adds the row when there is none yet', async () => {
    const { zones, queries } = setUp(false)
    await zones.save('Europe/London')
    expect(argsOf(queries[1], 'insert')).toEqual([
      { household_id: 'h1', app_slug: 'calendar', time_zone: 'Europe/London' },
    ])
  })

  it('tries again when the row was added a moment before, and throws on anything else', async () => {
    const raced = setUp(false, { code: '23505' })
    await raced.zones.save('Europe/London')
    expect(raced.queries.filter((query) => didCall(query, 'update'))).toHaveLength(2)
    await expect(setUp(false, { message: 'denied' }).zones.save('Europe/London')).rejects.toThrow(
      'calendar: add time zone failed: denied',
    )
  })
})
