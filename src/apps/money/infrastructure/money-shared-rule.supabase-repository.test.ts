import { describe, expect, it } from 'vitest'
import { createSupabaseSharedRuleRepository } from './money-shared-rule.supabase-repository'
import { createFakeSupabase } from './money-supabase.fake'

const setup = () => {
  const fake = createFakeSupabase()
  const rules = createSupabaseSharedRuleRepository({
    client: fake.client,
    householdId: 'home',
    userId: 'me',
  })
  return { rules, rows: () => fake.rows('money.shared_category_rules') }
}

describe('createSupabaseSharedRuleRepository', () => {
  it('remembers a description for the household', async () => {
    const { rules, rows } = setup()
    await rules.save({ match: 'ntuc', categoryId: 'groceries' })
    expect(rows()).toEqual([
      expect.objectContaining({
        household_id: 'home',
        created_by: 'me',
        match: 'ntuc',
        category_id: 'groceries',
      }),
    ])
  })

  it('has one category for a description, the latest', async () => {
    const { rules, rows } = setup()
    await rules.save({ match: 'ntuc', categoryId: 'groceries' })
    await rules.save({ match: 'ntuc', categoryId: 'household' })
    expect(rows().map((row) => row.category_id)).toEqual(['household'])
  })
})
