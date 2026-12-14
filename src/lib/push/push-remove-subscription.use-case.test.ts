import { describe, expect, it } from 'vitest'
import { createMemoryPushRepository } from './push-subscription.memory-repository'
import { removeSubscription } from './push-remove-subscription.use-case'
import { createPushRowMock } from './push.mocks'

describe('removeSubscription', () => {
  it('marks the phone deleted', async () => {
    const repo = createMemoryPushRepository({ ownerId: 'u1', seed: [createPushRowMock()] })
    expect(await removeSubscription(repo)(createPushRowMock().endpoint)).toEqual({
      ok: true,
      value: null,
    })
    expect(repo.all()[0]?.isDeleted).toBe(true)
  })

  it('refuses something that is not a push address', async () => {
    const repo = createMemoryPushRepository({ ownerId: 'u1', seed: [createPushRowMock()] })
    expect(await removeSubscription(repo)('not a url')).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(repo.all()[0]?.isDeleted).toBe(false)
  })
})
