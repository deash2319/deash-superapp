import { describe, expect, it } from 'vitest'
import { argsOf, createSupabaseFake } from '../../../test/supabase-fake'
import { createSupabasePushRecipientRepository } from './push-recipient.supabase-repository'

const at = new Date('2026-12-14T10:00:00.000Z')
const row = {
  id: 's1',
  owner_id: 'u1',
  app_slug: 'aligner',
  endpoint: 'https://web.push.apple.com/a',
  p256dh: 'p',
  auth: 'a',
}

describe('Supabase push recipient repository', () => {
  it("lists one person's live phones for one app", async () => {
    const fake = createSupabaseFake({ 'core.push_subscriptions': { data: [row] } })
    const repository = createSupabasePushRecipientRepository(fake.client)
    expect(await repository.listFor('u1', 'aligner')).toEqual([
      {
        id: 's1',
        ownerId: 'u1',
        appSlug: 'aligner',
        endpoint: row.endpoint,
        keys: { p256dh: 'p', auth: 'a' },
      },
    ])
    const calls = fake.queries[0]?.calls
    expect(calls).toContainEqual({ method: 'eq', args: ['owner_id', 'u1'] })
    expect(calls).toContainEqual({ method: 'eq', args: ['app_slug', 'aligner'] })
    expect(calls).toContainEqual({ method: 'eq', args: ['is_deleted', false] })
  })

  it('throws when the list fails', async () => {
    const fake = createSupabaseFake({ 'core.push_subscriptions': { error: { message: 'down' } } })
    await expect(
      createSupabasePushRecipientRepository(fake.client).listFor('u1', 'aligner'),
    ).rejects.toThrow('push: list phones failed: down')
  })

  it('records when a phone was last reached', async () => {
    const fake = createSupabaseFake()
    await createSupabasePushRecipientRepository(fake.client).markSent('s1', at)
    expect(argsOf(fake.queries[0], 'update')).toEqual([{ last_sent_at: at.toISOString() }])
  })

  it('forgets a phone that is gone by marking it deleted', async () => {
    const fake = createSupabaseFake()
    await createSupabasePushRecipientRepository(fake.client).markGone('s1', at)
    expect(argsOf(fake.queries[0], 'update')).toEqual([
      { is_deleted: true, deleted_at: at.toISOString(), deleted_by: null },
    ])
  })

  it('throws when a mark fails', async () => {
    const fake = createSupabaseFake({ 'core.push_subscriptions': { error: { message: 'x' } } })
    const repository = createSupabasePushRecipientRepository(fake.client)
    await expect(repository.markSent('s1', at)).rejects.toThrow('mark sent')
    await expect(repository.markGone('s1', at)).rejects.toThrow('forget phone')
  })
})
