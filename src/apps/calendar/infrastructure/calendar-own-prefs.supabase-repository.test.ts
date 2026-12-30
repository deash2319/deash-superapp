import { describe, expect, it } from 'vitest'
import { createOwnPrefs } from './calendar-own-prefs.supabase-repository'
import {
  argsOf,
  createCalendarSupabaseFake,
  didCall,
  eqFilters,
  type FakeCall,
} from './calendar-supabase.fake'

const isInsert = (calls: FakeCall[]) => calls.some(({ method }) => method === 'insert')

const setUp = (hasRow: boolean, insertError: { code?: string; message?: string } | null = null) => {
  const fake = createCalendarSupabaseFake({
    'core.user_app_prefs': (calls) =>
      isInsert(calls) ? { error: insertError } : { data: hasRow ? [{ id: 'p1' }] : [] },
  })
  const prefs = createOwnPrefs({ client: fake.client, householdId: 'h1', userId: 'u1' })
  return { ...fake, prefs }
}

const own = { household_id: 'h1', user_id: 'u1', app_slug: 'calendar', is_deleted: false }

describe('the person’s own Calendar row', () => {
  it('is changed when it is there', async () => {
    const { prefs, queries } = setUp(true)
    await prefs.write({ laptop_layout: 'phone' }, 'view settings')
    expect(queries).toHaveLength(1)
    expect(argsOf(queries[0], 'update')).toEqual([{ laptop_layout: 'phone' }])
    expect(eqFilters(queries[0])).toEqual(own)
  })

  it('is added when there is none yet', async () => {
    const { prefs, queries } = setUp(false)
    await prefs.write({ laptop_layout: 'phone' }, 'view settings')
    expect(argsOf(queries[1], 'insert')).toEqual([
      { household_id: 'h1', app_slug: 'calendar', laptop_layout: 'phone' },
    ])
  })

  it('is changed after all when it was added a moment before, and throws on anything else', async () => {
    const raced = setUp(false, { code: '23505' })
    await raced.prefs.write({ laptop_layout: 'phone' }, 'view settings')
    expect(raced.queries.filter((query) => didCall(query, 'update'))).toHaveLength(2)
    await expect(
      setUp(false, { message: 'denied' }).prefs.write({ laptop_layout: 'phone' }, 'view settings'),
    ).rejects.toThrow('calendar: add view settings failed: denied')
  })

  it('is read by its columns, null when there is none', async () => {
    const { prefs, queries } = setUp(true)
    expect(await prefs.read('id', 'view settings')).toEqual({ id: 'p1' })
    expect(argsOf(queries[0], 'select')).toEqual(['id'])
    expect(eqFilters(queries[0])).toEqual(own)
    expect(await setUp(false).prefs.read('id', 'view settings')).toBeNull()
  })
})
