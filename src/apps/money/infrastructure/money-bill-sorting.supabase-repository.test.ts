import { describe, expect, it, vi } from 'vitest'
import { createSupabaseBillSortingRepository } from './money-bill-sorting.supabase-repository'
import { createFakeSupabase } from './money-supabase.fake'

const category = (id: string, change: Record<string, unknown> = {}) => ({
  id,
  household_id: 'home',
  owner_id: null,
  name: id,
  icon: null,
  parent_id: null,
  monthly_budget_cents: null,
  position: 0,
  split_person_id: null,
  split_percent: null,
  is_deleted: false,
  ...change,
})
const friend = (id: string, name: string, change: Record<string, unknown> = {}) => ({
  id,
  household_id: 'home',
  name,
  paynow_name: null,
  is_deleted: false,
  ...change,
})

const setup = () => {
  const fake = createFakeSupabase({
    'money.categories': [
      category('food'),
      category('ramen', { parent_id: 'food', icon: '🍜' }),
      category('old', { is_deleted: true }),
      category('mine', { owner_id: 'me' }),
      category('theirs', { household_id: 'elsewhere' }),
    ],
    'money.shared_category_rules': [
      { id: 'r1', household_id: 'home', match: 'ntuc', category_id: 'food', is_deleted: false },
      { id: 'r2', household_id: 'home', match: 'grab', category_id: 'food', is_deleted: true },
      { id: 'r3', household_id: 'elsewhere', match: 'ikea', category_id: 'x', is_deleted: false },
    ],
    'money.friends': [
      friend('f1', 'Mei', { paynow_name: 'TAN MEI LING' }),
      friend('f2', 'Jun', { is_deleted: true }),
      friend('f3', 'Zed', { household_id: 'elsewhere' }),
    ],
    'core.household_members': [
      { id: 'm1', household_id: 'home', user_id: 'me' },
      { id: 'm2', household_id: 'home', user_id: 'partner' },
      { id: 'm3', household_id: 'elsewhere', user_id: 'zed' },
    ],
    'core.profiles': [
      { id: 'me', display_name: 'Deon' },
      { id: 'partner', display_name: null },
      { id: 'zed', display_name: 'Zed' },
    ],
  })
  return { fake, bills: createSupabaseBillSortingRepository(fake.client) }
}

describe('createSupabaseBillSortingRepository', () => {
  it('takes bills through the function that counts the tries', async () => {
    const { fake, bills } = setup()
    const take = vi.fn(() => [{ id: 'b1', household_id: 'home', description: 'Ippudo' }])
    fake.onCall('money.take_bills_to_sort', take)
    expect(await bills.take(50)).toEqual([{ id: 'b1', householdId: 'home', description: 'Ippudo' }])
    expect(take).toHaveBeenCalledWith({ p_limit: 50 })
  })

  it("reads a household's shared categories, what it was taught, and every name to leave out", async () => {
    const { bills } = setup()
    const home = await bills.household('home')
    expect(home.categories.map(({ id }) => id)).toEqual(['food', 'ramen'])
    expect(home.rules).toEqual([{ match: 'ntuc', categoryId: 'food' }])
    expect(home.names).toEqual(['Deon', 'Mei TAN MEI LING', 'Jun '])
  })

  it('files a bill through the function that only fills blanks', async () => {
    const { fake, bills } = setup()
    const file = vi.fn().mockReturnValueOnce(true).mockReturnValueOnce(false)
    fake.onCall('money.file_bill', file)
    const bill = { id: 'b1', householdId: 'home', description: 'Ippudo' }
    expect(await bills.file(bill, 'ramen')).toBe(true)
    expect(await bills.file(bill, null)).toBe(false)
    expect(file.mock.calls).toEqual([
      [{ p_id: 'b1', p_description: 'Ippudo', p_category: 'ramen' }],
      [{ p_id: 'b1', p_description: 'Ippudo', p_category: null }],
    ])
  })

  it('throws when the database says no', async () => {
    await expect(setup().bills.take(1)).rejects.toThrow('take bills to sort')
  })
})
