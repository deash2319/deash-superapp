/** Test-only: one signed-in person, their household and ready-made database rows. */
import type { MoneyDb } from './money-rows.supabase-repository'
import { createFakeSupabase } from './money-supabase.fake'

export const ME = 'user-me'
export const PARTNER = 'user-partner'
export const HOUSEHOLD = 'household-1'
export const NOW = new Date('2026-12-14T08:00:00.000Z')

/** A fake database and the `MoneyDb` a repository needs, signed in as ME. */
export const fakeDb = (seed: Parameters<typeof createFakeSupabase>[0] = {}) => {
  const fake = createFakeSupabase(seed)
  const db: MoneyDb = { client: fake.client, householdId: HOUSEHOLD, userId: ME, now: () => NOW }
  return { ...fake, db }
}

/**
 * Gives a fake database `money.save_friend_bill`, as the migration has it: the bill and its shares
 * in one go. pgTAP tests the real one; this only lets what comes after a save be tested.
 */
export const withFriendBillFunction = (fake: ReturnType<typeof createFakeSupabase>) => {
  fake.onCall('money.save_friend_bill', ({ p_bill, p_shares }) => {
    const bill = p_bill as Record<string, unknown>
    const shares = p_shares as Record<string, unknown>[]
    const bills = fake.rows('money.friend_bills')
    const before = bills.find(({ id }) => id === bill.id)
    if (before?.is_deleted) return 'not-found'
    if (before) Object.assign(before, { ...bill, created_at: before.created_at })
    else bills.push({ ...bill, scan_id: null, created_by: ME, is_deleted: false })
    const rows = fake.rows('money.friend_shares')
    for (const row of rows.filter(({ bill_id }) => bill_id === bill.id)) {
      if (!shares.some(({ id }) => id === row.id)) row.is_deleted = true
    }
    for (const share of shares) {
      const row = rows.find(({ id }) => id === share.id)
      if (row) Object.assign(row, share)
      else rows.push({ ...share, bill_id: bill.id, settled_by: null, is_deleted: false })
    }
    return 'saved'
  })
  return fake
}

export const live = { is_deleted: false, household_id: HOUSEHOLD }

export const transactionDbRow = (id: string, extra: Record<string, unknown> = {}) => ({
  ...live,
  id,
  owner_id: ME,
  spent_on: '2026-12-01',
  description: 'Kopi',
  amount_cents: 180,
  kind: 'spend',
  category_id: null,
  note: null,
  source: 'app',
  source_ref: null,
  created_by: ME,
  created_at: '2026-12-01T01:00:00.000Z',
  ...extra,
})
