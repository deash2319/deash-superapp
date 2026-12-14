import { describe, expect, it } from 'vitest'
import { loadMoneyHousehold } from './money-household.supabase-repository'
import { createFakeSupabase } from './money-supabase.fake'
import { HOUSEHOLD, ME, PARTNER } from './money-test-rows.fixture'

const member = (user_id: string, created_at: string, extra: Record<string, unknown> = {}) => ({
  household_id: HOUSEHOLD,
  user_id,
  created_at,
  is_deleted: false,
  ...extra,
})

describe('loadMoneyHousehold', () => {
  it('finds your household and both names', async () => {
    const { client } = createFakeSupabase({
      'core.household_members': [member(ME, '2026-01-01'), member(PARTNER, '2026-01-02')],
      'core.profiles': [
        { id: ME, display_name: 'Deon', is_deleted: false },
        { id: PARTNER, display_name: 'Ash', is_deleted: false },
      ],
    })
    expect(await loadMoneyHousehold(client, ME)).toEqual({
      householdId: HOUSEHOLD,
      people: { me: { id: ME, name: 'Deon' }, partner: { id: PARTNER, name: 'Ash' } },
    })
  })

  it('uses plain labels when a name is missing, and no partner when alone', async () => {
    const { client } = createFakeSupabase({
      'core.household_members': [member(ME, '2026-01-01')],
    })
    expect(await loadMoneyHousehold(client, ME)).toEqual({
      householdId: HOUSEHOLD,
      people: { me: { id: ME, name: 'You' }, partner: null },
    })
  })

  it('falls back to "Partner" for a partner without a profile, and skips who left', async () => {
    const { client } = createFakeSupabase({
      'core.household_members': [
        member(ME, '2026-01-01'),
        member(PARTNER, '2026-01-02'),
        member('user-old', '2025-01-01', { is_deleted: true }),
      ],
    })
    const household = await loadMoneyHousehold(client, ME)
    expect(household?.people.partner).toEqual({ id: PARTNER, name: 'Partner' })
  })

  it('is null when you belong to no household', async () => {
    const { client } = createFakeSupabase()
    expect(await loadMoneyHousehold(client, ME)).toBeNull()
  })
})
