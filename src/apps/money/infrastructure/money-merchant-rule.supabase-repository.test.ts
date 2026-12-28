import { describe, expect, it } from 'vitest'
import { createSupabaseMerchantRuleRepository } from './money-merchant-rule.supabase-repository'
import { fakeDb, live, ME, PARTNER } from './money-test-rows.fixture'

const TABLE = 'money.merchant_rules'
const ruleDbRow = (id: string, extra: Record<string, unknown> = {}) => ({
  ...live,
  id,
  owner_id: ME,
  match: 'grab',
  category_id: 'transport',
  ...extra,
})

describe('Supabase merchant rules', () => {
  it('lists your own live rules', async () => {
    const { db } = fakeDb({
      [TABLE]: [
        ruleDbRow('r1'),
        ruleDbRow('r2', { is_deleted: true }),
        ruleDbRow('r3', { owner_id: PARTNER }),
      ],
    })
    const rules = await createSupabaseMerchantRuleRepository(db).listOwn()
    expect(rules).toEqual([{ id: 'r1', ownerId: ME, match: 'grab', categoryId: 'transport' }])
  })

  it('moves the rule for the same words instead of adding a second one', async () => {
    const { db, rows } = fakeDb({ [TABLE]: [ruleDbRow('r1')] })
    await createSupabaseMerchantRuleRepository(db).save({
      id: 'r9',
      ownerId: ME,
      match: 'grab',
      categoryId: 'food',
    })
    expect(rows(TABLE)).toEqual([expect.objectContaining({ id: 'r1', category_id: 'food' })])
  })

  it('adds a rule for new words', async () => {
    const { db, rows } = fakeDb({ [TABLE]: [ruleDbRow('r1')] })
    await createSupabaseMerchantRuleRepository(db).save({
      id: 'r2',
      ownerId: ME,
      match: 'ntuc',
      categoryId: 'groceries',
    })
    expect(rows(TABLE).map((row) => row.id)).toEqual(['r1', 'r2'])
  })
})
