import { describe, expect, it } from 'vitest'
import { argsOf, createSupabaseFake } from '../../../../test/supabase-fake'
import { alignerDbError, findAlignerHouseholdId } from './aligner-household.supabase-repository'

describe('findAlignerHouseholdId', () => {
  it("returns the person's household from core.household_members", async () => {
    const fake = createSupabaseFake({
      'core.household_members': { data: { household_id: 'h1' } },
    })
    expect(await findAlignerHouseholdId(fake.client, 'u1')).toBe('h1')
    const [query] = fake.queries
    expect(argsOf(query, 'eq')).toEqual(['user_id', 'u1'])
    expect(query?.calls).toContainEqual({ method: 'eq', args: ['is_deleted', false] })
  })

  it('returns null for someone in no household', async () => {
    const fake = createSupabaseFake({ 'core.household_members': { data: null } })
    expect(await findAlignerHouseholdId(fake.client, 'u1')).toBeNull()
  })

  it('throws when the database fails', async () => {
    const fake = createSupabaseFake({
      'core.household_members': { error: { message: 'boom' } },
    })
    await expect(findAlignerHouseholdId(fake.client, 'u1')).rejects.toThrow(
      'aligner: find household failed: boom',
    )
  })
})

describe('alignerDbError', () => {
  it('falls back to the error code', () => {
    expect(alignerDbError('x', { code: '42501' }).message).toBe('aligner: x failed: 42501')
  })
})
