import type { SupabaseClient } from '@supabase/supabase-js'
import { expect, it, vi } from 'vitest'
import { listFoodTotals, TOTALS_PAGE_SIZE } from './macros-food-totals.supabase-repository'

const setup = (...pages: unknown[]) => {
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
    order: vi.fn(() => query),
    range: vi.fn(async () => pages.shift()),
  }
  const client = { schema: () => ({ from: () => query }) } as unknown as SupabaseClient
  return { query, context: { client, householdId: 'h1', userId: 'p1' } }
}
const row = { id: 'e1', eaten_on: '2026-12-14', calories: '610.5', protein_g: 30, meal: 'lunch' }

it('reads every page, for the person asked for', async () => {
  const { query, context } = setup(
    { data: Array(TOTALS_PAGE_SIZE).fill(row), error: null },
    { data: [row], error: null },
  )
  const totals = await listFoodTotals(context, 'p2')
  expect(totals).toHaveLength(TOTALS_PAGE_SIZE + 1)
  expect(totals[0]).toEqual({ eatenOn: '2026-12-14', calories: 610.5, proteinG: 30, meal: 'lunch' })
  expect(query.eq).toHaveBeenCalledWith('person_id', 'p2')
  expect(query.range).toHaveBeenLastCalledWith(TOTALS_PAGE_SIZE, 2 * TOTALS_PAGE_SIZE - 1)
})

it('throws when the database refuses', async () => {
  const { context } = setup({ data: null, error: { message: 'no' } })
  await expect(listFoodTotals(context, 'p1')).rejects.toThrow('no')
})
