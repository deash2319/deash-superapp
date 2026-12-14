import { describe, expect, it } from 'vitest'
import { argsOf, createSupabaseFake, type FakeAnswer } from '../../../test/supabase-fake'
import {
  createSupabaseThemeRepository,
  findThemeHouseholdId,
} from './theme-preference.supabase-repository'

const setup = (answer: FakeAnswer = {}) => {
  const fake = createSupabaseFake({ 'core.user_app_prefs': answer })
  const repository = createSupabaseThemeRepository({
    client: fake.client,
    householdId: 'h1',
    userId: 'u1',
  })
  return { fake, repository }
}

const duplicate = { message: 'duplicate key', code: '23505' } as { message: string }

describe('Supabase theme repository', () => {
  it("reads only the signed-in person's live row for the app", async () => {
    const { fake, repository } = setup({ data: { id: 'p1', theme: 'light' } })
    expect(await repository.find('aligner')).toBe('light')
    const calls = fake.queries[0]?.calls
    expect(calls).toContainEqual({ method: 'eq', args: ['user_id', 'u1'] })
    expect(calls).toContainEqual({ method: 'eq', args: ['app_slug', 'aligner'] })
    expect(calls).toContainEqual({ method: 'eq', args: ['is_deleted', false] })
  })

  it('returns null when the person never picked', async () => {
    const { repository } = setup({ data: null })
    expect(await repository.find('aligner')).toBeNull()
  })

  it('updates the row the app already has', async () => {
    const { fake, repository } = setup((calls) =>
      calls.some((call) => call.method === 'select') ? { data: { id: 'p1', theme: 'system' } } : {},
    )
    await repository.save('aligner', 'dark')
    const write = fake.queries[1]
    expect(argsOf(write, 'update')).toEqual([{ theme: 'dark' }])
    expect(argsOf(write, 'eq')).toEqual(['id', 'p1'])
  })

  it('adds a row for an app with none yet', async () => {
    const { fake, repository } = setup((calls) =>
      calls.some((call) => call.method === 'select') ? { data: null } : {},
    )
    await repository.save('aligner', 'light')
    expect(argsOf(fake.queries[1], 'insert')).toEqual([
      { household_id: 'h1', app_slug: 'aligner', theme: 'light' },
    ])
  })

  it('updates the row a second tap added at the same moment', async () => {
    let lookups = 0
    const { fake, repository } = setup((calls) => {
      if (calls.some((call) => call.method === 'insert')) return { error: duplicate }
      if (calls.some((call) => call.method === 'select')) {
        lookups += 1
        return { data: lookups === 1 ? null : { id: 'p2', theme: 'light' } }
      }
      return {}
    })
    await repository.save('aligner', 'dark')
    const write = fake.queries.at(-1)
    expect(argsOf(write, 'update')).toEqual([{ theme: 'dark' }])
    expect(argsOf(write, 'eq')).toEqual(['id', 'p2'])
  })

  it('throws when adding fails for another reason', async () => {
    const { repository } = setup((calls) =>
      calls.some((call) => call.method === 'insert')
        ? { error: { message: 'down' } }
        : { data: null },
    )
    await expect(repository.save('aligner', 'dark')).rejects.toThrow(
      'theme: add choice failed: down',
    )
  })

  it('throws when the lookup fails', async () => {
    const { repository } = setup({ error: { message: 'down' } })
    await expect(repository.find('aligner')).rejects.toThrow('theme: find choice failed: down')
  })

  it('never deletes a row', async () => {
    const { fake, repository } = setup({ data: { id: 'p1', theme: 'dark' } })
    await repository.save('aligner', 'system')
    expect(
      fake.queries.flatMap((query) => query.calls).some((call) => call.method === 'delete'),
    ).toBe(false)
  })
})

describe('findThemeHouseholdId', () => {
  it("returns the person's household", async () => {
    const fake = createSupabaseFake({ 'core.household_members': { data: { household_id: 'h1' } } })
    expect(await findThemeHouseholdId(fake.client, 'u1')).toBe('h1')
  })

  it('returns null for someone in no household', async () => {
    const fake = createSupabaseFake({ 'core.household_members': { data: null } })
    expect(await findThemeHouseholdId(fake.client, 'u1')).toBeNull()
  })

  it('throws when the lookup fails', async () => {
    const fake = createSupabaseFake({ 'core.household_members': { error: { message: 'down' } } })
    await expect(findThemeHouseholdId(fake.client, 'u1')).rejects.toThrow(
      'theme: find household failed: down',
    )
  })
})
