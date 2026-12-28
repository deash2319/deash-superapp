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
