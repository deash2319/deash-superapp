import { describe, expect, it, vi } from 'vitest'
import { createSupabaseSharedRuleRepository } from './money-shared-rule.supabase-repository'
import { createFakeSupabase } from './money-supabase.fake'

const setup = () => {
  const fake = createFakeSupabase()
  const rules = createSupabaseSharedRuleRepository({
    client: fake.client,
    householdId: 'home',
    userId: 'me',
  })
  return { fake, rules, rows: () => fake.rows('money.shared_category_rules') }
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

  it('leads to another category when one is deleted', async () => {
    const { rules, rows } = setup()
    await rules.save({ match: 'ntuc', categoryId: 'supermarket' })
    await rules.save({ match: 'grab', categoryId: 'taxi' })
    await rules.moveCategory('supermarket', 'groceries')
    expect(rows().map((row) => row.category_id)).toEqual(['groceries', 'taxi'])
  })

  it('only logs what goes wrong, without the words', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { rules, fake } = setup()
    fake.failNext('insert', 'money.shared_category_rules')
    await rules.save({ match: 'ntuc', categoryId: 'groceries' })
    expect(logged).toHaveBeenCalledOnce()
    expect(JSON.stringify(logged.mock.calls)).not.toContain('ntuc')
    logged.mockRestore()
  })
})
