import { describe, expect, it, vi } from 'vitest'
import { createFakeSupabase } from '../infrastructure/money-supabase.fake'
import {
  createDatabaseMoneyContainer,
  createMockMoneyContainer,
  createSupabaseMoneyContainer,
  type MoneyServerActions,
} from './money.container'

const today = new Date(2026, 11, 20)

describe('createMockMoneyContainer', () => {
  it('runs every action on the sample data, and changes show in the overview', async () => {
    const app = createMockMoneyContainer('sample', today)
    const before = await app.getOverview({ month: '2026-12', today })
    const loose = before.mine.transactions.find(({ categoryId }) => categoryId === null)
    const food = before.mineCategories.find(({ name }) => name === 'Food')
    expect(loose && food).toBeTruthy()
    await app.categoriseTransaction({
      transactionId: loose?.id ?? '',
      categoryId: food?.id ?? '',
      remember: false,
    })
    const after = await app.getOverview({ month: '2026-12', today })
    expect(after.mine.needsCategoryCount).toBe(0)
  })

  it('starts empty when asked', async () => {
    const app = createMockMoneyContainer('empty', today)
    const overview = await app.getOverview({ month: '2026-12', today })
    expect(overview.us.expenses).toHaveLength(0)
    expect(overview.balanceCents).toBe(0)
  })

  it('reads a receipt photo with the sample reader', async () => {
    const app = createMockMoneyContainer('sample', today)
    const result = await app.readReceipt({ mimeType: 'image/jpeg', base64: 'abcd' })
    expect(result.ok && result.value.lines).toHaveLength(5)
  })
})

describe('createSupabaseMoneyContainer', () => {
  it('runs the use cases on Supabase repositories for this household', async () => {
    const fake = createFakeSupabase()
    const app = createSupabaseMoneyContainer(fake.client, {
      householdId: 'household-1',
      people: { me: { id: 'user-me', name: 'Deon' }, partner: null },
    })
    await app.savePot({ id: null, name: 'Japan', targetCents: 100000, targetOn: null })
    expect(fake.rows('money.pots')).toEqual([
      expect.objectContaining({
        name: 'Japan',
        household_id: 'household-1',
        created_by: 'user-me',
      }),
    ])
  })
})

describe('createDatabaseMoneyContainer', () => {
  it('sends today as the phone’s wall-clock time and reads receipts in the browser first', async () => {
    const getOverview = vi.fn().mockResolvedValue('overview')
    const reader = vi.fn()
    const actions = { getOverview } as unknown as MoneyServerActions
    const app = createDatabaseMoneyContainer(actions, reader)
    expect(await app.getOverview({ month: '2026-12', today })).toBe('overview')
    expect(getOverview).toHaveBeenCalledWith({ month: '2026-12', today: '2026-12-20T00:00:00' })
    const result = await app.readReceipt({ mimeType: 'image/gif' as never, base64: 'x' })
    expect(result.ok).toBe(false)
    expect(reader).not.toHaveBeenCalled()
  })
})
