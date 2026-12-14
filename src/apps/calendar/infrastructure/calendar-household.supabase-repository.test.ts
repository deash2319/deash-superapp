import { describe, expect, it } from 'vitest'
import { argsOf, createCalendarSupabaseFake, eqFilters } from './calendar-supabase.fake'
import { calendarDbError, findCalendarHouseholdId } from './calendar-household.supabase-repository'

describe('finding the household', () => {
  it('reads the signed-in person’s live membership', async () => {
    const { client, queries } = createCalendarSupabaseFake({
      'core.household_members': { data: [{ household_id: 'h1' }] },
    })
    await expect(findCalendarHouseholdId(client, 'u1')).resolves.toBe('h1')
    expect(queries[0]?.schema).toBe('core')
    expect(eqFilters(queries[0])).toEqual({ user_id: 'u1', is_deleted: false })
    expect(argsOf(queries[0], 'limit')).toEqual([1])
  })

  it('gives null for someone in no household', async () => {
    const { client } = createCalendarSupabaseFake({ 'core.household_members': { data: [] } })
    await expect(findCalendarHouseholdId(client, 'u1')).resolves.toBeNull()
  })

  it('throws when the database fails', async () => {
    const { client } = createCalendarSupabaseFake({
      'core.household_members': { error: { message: 'down' } },
    })
    await expect(findCalendarHouseholdId(client, 'u1')).rejects.toThrow(
      'calendar: find household failed: down',
    )
  })
})

describe('database errors', () => {
  it('say what failed, falling back to the code', () => {
    expect(calendarDbError('save', { code: '42501' }).message).toBe('calendar: save failed: 42501')
    expect(calendarDbError('save', {}).message).toBe('calendar: save failed: unknown error')
  })
})
