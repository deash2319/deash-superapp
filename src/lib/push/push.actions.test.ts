import { beforeEach, describe, expect, it, vi } from 'vitest'
import { removePushSubscription, savePushSubscription } from './push.actions'

const app = vi.hoisted(() => ({
  save: vi.fn(async () => ({ ok: true, value: null })),
  remove: vi.fn(async () => ({ ok: true, value: null })),
}))
const queries = vi.hoisted(() => ({ getSignedInPush: vi.fn(async () => app) }))
vi.mock('./push.queries', () => queries)

const draft = {
  appSlug: 'aligner',
  endpoint: 'https://web.push.apple.com/a',
  keys: { p256dh: 'p', auth: 'a' },
}

beforeEach(() => vi.clearAllMocks())

describe('push actions', () => {
  it('saves a checked phone as the signed-in person', async () => {
    expect(await savePushSubscription(draft)).toEqual({ ok: true, value: null })
    expect(app.save).toHaveBeenCalledWith({ ...draft, userAgent: null })
  })

  it('removes a phone by its address', async () => {
    expect(await removePushSubscription(draft.endpoint)).toEqual({ ok: true, value: null })
    expect(app.remove).toHaveBeenCalledWith(draft.endpoint)
  })

  it('turns away bad input before looking up who is signed in', async () => {
    expect(await savePushSubscription({ ...draft, endpoint: 'nope' })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await removePushSubscription(42)).toEqual({ ok: false, error: 'invalid-input' })
    expect(queries.getSignedInPush).not.toHaveBeenCalled()
  })
})
