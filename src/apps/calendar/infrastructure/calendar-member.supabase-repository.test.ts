import { describe, expect, it } from 'vitest'
import { createSupabaseMemberRepository } from './calendar-member.supabase-repository'
import { argsOf, createCalendarSupabaseFake, eqFilters } from './calendar-supabase.fake'

const setUp = (answers: Parameters<typeof createCalendarSupabaseFake>[0]) => {
  const fake = createCalendarSupabaseFake(answers)
  return {
    ...fake,
    members: createSupabaseMemberRepository({ client: fake.client, householdId: 'h1' }),
  }
}

describe('household members in Supabase', () => {
  it('gives each member with their profile name, in the order they joined', async () => {
    const { members, queries } = setUp({
      'core.household_members': { data: [{ user_id: 'u1' }, { user_id: 'u2' }] },
      'core.profiles': {
        data: [
          { id: 'u2', display_name: 'Ash' },
          { id: 'u1', display_name: 'Deon' },
        ],
      },
    })
    await expect(members.listMembers()).resolves.toEqual([
      { id: 'u1', name: 'Deon' },
      { id: 'u2', name: 'Ash' },
    ])
    expect(eqFilters(queries[0])).toEqual({ household_id: 'h1', is_deleted: false })
    expect(argsOf(queries[1], 'in')).toEqual(['id', ['u1', 'u2']])
  })

  it('still lists someone with no profile yet, with no name', async () => {
    const { members } = setUp({
      'core.household_members': { data: [{ user_id: 'u1' }] },
      'core.profiles': { data: [] },
    })
    await expect(members.listMembers()).resolves.toEqual([{ id: 'u1', name: '' }])
  })

  it('reads no names for an empty household', async () => {
    const { members, queries } = setUp({ 'core.household_members': { data: [] } })
    await expect(members.listMembers()).resolves.toEqual([])
    expect(queries).toHaveLength(1)
  })

  it('throws when either read fails', async () => {
    await expect(
      setUp({ 'core.household_members': { error: { message: 'x' } } }).members.listMembers(),
    ).rejects.toThrow('list members')
    await expect(
      setUp({
        'core.household_members': { data: [{ user_id: 'u1' }] },
        'core.profiles': { error: { message: 'x' } },
      }).members.listMembers(),
    ).rejects.toThrow('list member names')
  })
})
