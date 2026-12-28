import { describe, expect, it, vi } from 'vitest'
import { createSupabaseFake } from '../../../test/supabase-fake'
import { createMemoryPushRepository } from './push-subscription.memory-repository'
import {
  createPushContainer,
  createPushNotifier,
  createSupabasePushContainer,
  createSupabasePushNotifier,
} from './push.container'
import type { PushSender } from './push.ports'

const draft = {
  appSlug: 'aligner',
  endpoint: 'https://web.push.apple.com/a',
  keys: { p256dh: 'p', auth: 'a' },
}
const message = { title: 'Hi', body: '', url: '/aligner' }

describe('push containers', () => {
  it('wires saving, removing and sending to the same phones', async () => {
    const repo = createMemoryPushRepository({ ownerId: 'u1', newId: () => 's1' })
    const app = createPushContainer(repo.subscriptions)
    const send = vi.fn<PushSender>(async () => 'sent')
    const { notify } = createPushNotifier(repo.recipients, send)

    await app.save(draft)
    expect(await notify('u1', 'aligner', message)).toMatchObject({ sent: 1 })
    await app.remove(draft.endpoint)
    expect(await notify('u1', 'aligner', message)).toMatchObject({ sent: 0 })
  })

  it('builds the Supabase versions on core.push_subscriptions', async () => {
    const fake = createSupabaseFake({ 'core.push_subscriptions': { data: [] } })
    const app = createSupabasePushContainer({
      client: fake.client,
      householdId: 'h1',
      userId: 'u1',
    })
    await app.remove(draft.endpoint)
    const { notify } = createSupabasePushNotifier(fake.client, vi.fn<PushSender>())
    await notify('u1', 'aligner', message)
    expect(fake.queries.map((query) => query.table)).toEqual([
      'push_subscriptions',
      'push_subscriptions',
    ])
  })
})
