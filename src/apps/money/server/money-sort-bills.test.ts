// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeSupabase } from '../infrastructure/money-supabase.fake'
import { runMoneySortBills } from './money-sort-bills'

const deps = vi.hoisted(() => ({ generateObject: vi.fn(), admin: null as unknown }))
vi.mock('@/integrations/ai/ai', () => ({ generateObject: deps.generateObject }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => deps.admin }))

const category = (id: string, name: string, position: number, parent_id: string | null = null) => ({
  id,
  household_id: 'home',
  owner_id: null,
  name,
  icon: null,
  parent_id,
  monthly_budget_cents: 90_000,
  position,
  split_person_id: null,
  split_percent: null,
  is_deleted: false,
})
const file = vi.fn()

beforeEach(() => {
  const fake = createFakeSupabase({
    'money.categories': [
      { ...category('food', 'Food', 0), split_person_id: 'me', split_percent: 65 },
      category('ramen', 'Ramen', 0, 'food'),
      category('travel', 'Travel', 1),
    ],
    'money.friends': [
      { id: 'f1', household_id: 'home', name: 'Mei', paynow_name: null, is_deleted: false },
    ],
    'core.household_members': [{ id: 'm1', household_id: 'home', user_id: 'me' }],
    'core.profiles': [{ id: 'me', display_name: 'Deon' }],
  })
  fake.onCall('money.take_bills_to_sort', () => [
    { id: 'b1', household_id: 'home', description: 'Ippudo\nwith Mei' },
    { id: 'b2', household_id: 'home', description: 'Thing' },
    { id: 'b3', household_id: 'home', description: 'Flights' },
  ])
  fake.onCall('money.file_bill', file.mockReset().mockReturnValue(true))
  deps.admin = fake.client
  deps.generateObject.mockReset()
})

describe('runMoneySortBills', () => {
  it('files each bill as Gemini picks from the list', async () => {
    deps.generateObject.mockResolvedValue({
      ok: true,
      value: {
        bills: [
          { bill: 1, category: 2 },
          { bill: 2, category: 0 },
          { bill: 9, category: 1 },
        ],
      },
    })
    expect(await runMoneySortBills()).toEqual({ taken: 3, filed: 1, unsure: 1, failed: 1 })
    expect(file.mock.calls).toEqual([
      [expect.objectContaining({ p_id: 'b1', p_category: 'ramen' })],
      [expect.objectContaining({ p_id: 'b2', p_category: null })],
    ])
  })

  it('sends Gemini the descriptions and the category names, and nothing else', async () => {
    deps.generateObject.mockResolvedValue({ ok: true, value: { bills: [] } })
    await runMoneySortBills()
    const [request] = deps.generateObject.mock.calls[0] ?? []
    expect(request.messages).toEqual([
      {
        role: 'user',
        text: [
          'Categories:\n1. Food\n2. Food > Ramen\n3. Travel',
          'Bills:\n1. Ippudo with someone\n2. Thing\n3. Flights',
        ].join('\n\n'),
      },
    ])
    expect(request.messages[0]).not.toHaveProperty('images')
  })

  it('leaves everything to be tried again when Gemini does not answer', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    deps.generateObject.mockResolvedValue({ ok: false, error: { kind: 'rate-limited' } })
    expect(await runMoneySortBills()).toEqual({ taken: 3, filed: 0, unsure: 0, failed: 3 })
    expect(file).not.toHaveBeenCalled()
    expect(logged).toHaveBeenCalledExactlyOnceWith('money bills not sorted', 'rate-limited', '')
    logged.mockRestore()
  })

  it('logs what broke, never what a bill says', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    deps.generateObject.mockRejectedValue(new Error('no connection'))
    expect(await runMoneySortBills()).toMatchObject({ taken: 3, filed: 0 })
    expect(logged).toHaveBeenCalledExactlyOnceWith('money bills not sorted', 'no connection')
    logged.mockRestore()
  })
})
