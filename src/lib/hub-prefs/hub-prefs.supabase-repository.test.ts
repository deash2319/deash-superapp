import { describe, expect, it } from 'vitest'
import { argsOf, createSupabaseFake, type FakeAnswer } from '../../../test/supabase-fake'
import { createSupabaseHubPrefsRepository } from './hub-prefs.supabase-repository'

const setup = (answer: FakeAnswer = {}) => {
  const fake = createSupabaseFake({ 'core.hub_prefs': answer })
  const repository = createSupabaseHubPrefsRepository({
    client: fake.client,
    householdId: 'h1',
    userId: 'u1',
  })
  return { fake, repository }
}

const row = {
  id: 'p1',
  laptop_style: 'glass',
  phone_style: 'classic',
  backdrop: 'city',
  effect: 'match',
  laptop_widgets: [{ id: 'hub.ask', size: 'full' }, { id: 'broken' }],
  phone_widgets: null,
}

describe('Supabase hub prefs repository', () => {
  it("reads the person's own live row into the app's words", async () => {
    const { fake, repository } = setup({ data: row })
    expect(await repository.find()).toEqual({
      look: { laptopStyle: 'glass', phoneStyle: 'classic', backdrop: 'city', effect: 'match' },
      widgets: { laptop: [{ id: 'hub.ask', size: 'full' }], phone: null },
    })
    const calls = fake.queries[0]?.calls
    expect(calls).toContainEqual({ method: 'eq', args: ['user_id', 'u1'] })
    expect(calls).toContainEqual({ method: 'eq', args: ['is_deleted', false] })
  })

  it('is null for someone who never changed anything', async () => {
    expect(await setup({ data: null }).repository.find()).toBeNull()
  })

  it('writes only the column that changed', async () => {
    const { fake, repository } = setup((calls) =>
      calls.some((call) => call.method === 'select') ? { data: row } : {},
    )
    await repository.saveLook({ phoneStyle: 'glass' })
    expect(argsOf(fake.queries[1], 'update')).toEqual([{ phone_style: 'glass' }])
    expect(argsOf(fake.queries[1], 'eq')).toEqual(['id', 'p1'])
  })

  it('writes one screen’s widgets and leaves the other’s alone', async () => {
    const { fake, repository } = setup((calls) =>
      calls.some((call) => call.method === 'select') ? { data: row } : {},
    )
    await repository.saveWidgets('phone', [{ id: 'hub.ask', size: 'full' }])
    expect(argsOf(fake.queries[1], 'update')).toEqual([
      { phone_widgets: [{ id: 'hub.ask', size: 'full' }] },
    ])
  })

  it('adds the row on the first change', async () => {
    const { fake, repository } = setup((calls) =>
      calls.some((call) => call.method === 'select') ? { data: null } : {},
    )
    await repository.saveLook({ laptopStyle: 'glass' })
    expect(argsOf(fake.queries[1], 'insert')).toEqual([
      { household_id: 'h1', laptop_style: 'glass' },
    ])
  })

  it('updates the row another save added at the same moment', async () => {
    let lookups = 0
    const { fake, repository } = setup((calls) => {
      if (calls.some((call) => call.method === 'insert')) {
        return { error: { message: 'duplicate key', code: '23505' } as { message: string } }
      }
      if (calls.some((call) => call.method === 'select')) {
        lookups += 1
        return { data: lookups === 1 ? null : { ...row, id: 'p2' } }
      }
      return {}
    })
    await repository.saveLook({ effect: 'none' })
    expect(argsOf(fake.queries.at(-1), 'update')).toEqual([{ effect: 'none' }])
    expect(argsOf(fake.queries.at(-1), 'eq')).toEqual(['id', 'p2'])
  })

  it('throws when the database says no', async () => {
    const { repository } = setup({ error: { message: 'down' } })
    await expect(repository.find()).rejects.toThrow('hub prefs: find failed: down')
  })
})
