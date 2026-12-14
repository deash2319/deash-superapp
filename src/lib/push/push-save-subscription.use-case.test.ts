import { describe, expect, it } from 'vitest'
import { createMemoryPushRepository } from './push-subscription.memory-repository'
import { saveSubscription } from './push-save-subscription.use-case'

const draft = {
  appSlug: 'aligner',
  endpoint: 'https://web.push.apple.com/abc',
  keys: { p256dh: 'p', auth: 'a' },
}

describe('saveSubscription', () => {
  it('keeps the phone', async () => {
    const repo = createMemoryPushRepository({ ownerId: 'u1', newId: () => 's1' })
    expect(await saveSubscription(repo)(draft)).toEqual({ ok: true, value: null })
    expect(await repo.recipients.listFor('u1', 'aligner')).toEqual([
      { id: 's1', ownerId: 'u1', appSlug: 'aligner', endpoint: draft.endpoint, keys: draft.keys },
    ])
  })

  it('refuses a draft that is not a real push address', async () => {
    const repo = createMemoryPushRepository({ ownerId: 'u1' })
    expect(await saveSubscription(repo)({ ...draft, endpoint: 'ftp://x' })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(repo.all()).toEqual([])
  })
})
