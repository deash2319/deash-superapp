import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { argsOf, createSupabaseFake, type FakeAnswer } from '../../../test/supabase-fake'
import {
  createSupabasePushSubscriptionRepository,
  findPushHouseholdId,
} from './push-subscription.supabase-repository'

const draft = {
  appSlug: 'aligner',
  endpoint: 'https://web.push.apple.com/a',
  keys: { p256dh: 'p', auth: 'a' },
  userAgent: 'iPhone',
}

const setup = (answer: FakeAnswer = {}) => {
  const fake = createSupabaseFake({ 'core.push_subscriptions': answer })
  const repository = createSupabasePushSubscriptionRepository({
    client: fake.client,
    householdId: 'h1',
    userId: 'u1',
  })
  return { fake, repository }
}

describe('Supabase push subscription repository', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-12-14T10:00:00.000Z') })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('adds a new phone to the household', async () => {
    const { fake, repository } = setup({ data: null })
    await repository.save(draft)
    const [lookup, write] = fake.queries
    expect(lookup?.calls).toContainEqual({ method: 'eq', args: ['is_deleted', false] })
    expect(argsOf(write, 'insert')).toEqual([
      {
        app_slug: 'aligner',
        endpoint: draft.endpoint,
        p256dh: 'p',
        auth: 'a',
        user_agent: 'iPhone',
        household_id: 'h1',
      },
    ])
  })

  it('refreshes the keys of a phone already saved', async () => {
    const { fake, repository } = setup((calls) =>
      calls.some((call) => call.method === 'select') ? { data: { id: 's1' } } : {},
    )
    await repository.save(draft)
    const write = fake.queries[1]
    expect(argsOf(write, 'update')?.[0]).toMatchObject({ p256dh: 'p', auth: 'a' })
    expect(argsOf(write, 'eq')).toEqual(['id', 's1'])
    expect(argsOf(write, 'insert')).toBeUndefined()
  })

  it('throws when the lookup fails', async () => {
    const { repository } = setup({ error: { message: 'down' } })
    await expect(repository.save(draft)).rejects.toThrow('push: find phone failed: down')
  })

  it('removes a phone by marking it deleted, never with DELETE', async () => {
    const { fake, repository } = setup()
    await repository.remove(draft.endpoint)
    const query = fake.queries[0]
    expect(argsOf(query, 'update')).toEqual([
      { is_deleted: true, deleted_at: '2026-12-14T10:00:00.000Z', deleted_by: 'u1' },
    ])
    expect(query?.calls).toContainEqual({ method: 'eq', args: ['endpoint', draft.endpoint] })
    expect(query?.calls.some((call) => call.method === 'delete')).toBe(false)
  })
})

describe('findPushHouseholdId', () => {
  it("returns the person's household", async () => {
    const fake = createSupabaseFake({ 'core.household_members': { data: { household_id: 'h1' } } })
    expect(await findPushHouseholdId(fake.client, 'u1')).toBe('h1')
  })

  it('returns null for someone in no household', async () => {
    const fake = createSupabaseFake({ 'core.household_members': { data: null } })
    expect(await findPushHouseholdId(fake.client, 'u1')).toBeNull()
  })

  it('throws when the read fails', async () => {
    const fake = createSupabaseFake({ 'core.household_members': { error: { message: 'x' } } })
    await expect(findPushHouseholdId(fake.client, 'u1')).rejects.toThrow('find household')
  })
})
