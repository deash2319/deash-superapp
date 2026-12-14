import { describe, expect, it } from 'vitest'
import { fromPushDraft, pushSoftDeleteColumns, toStoredPushSubscription } from './push.mappers'

describe('push mappers', () => {
  it('reads a row as a phone a sender can reach', () => {
    expect(
      toStoredPushSubscription({
        id: 's1',
        owner_id: 'u1',
        app_slug: 'aligner',
        endpoint: 'https://web.push.apple.com/a',
        p256dh: 'p',
        auth: 'a',
      }),
    ).toEqual({
      id: 's1',
      ownerId: 'u1',
      appSlug: 'aligner',
      endpoint: 'https://web.push.apple.com/a',
      keys: { p256dh: 'p', auth: 'a' },
    })
  })

  it('throws on a row missing a column', () => {
    expect(() => toStoredPushSubscription({ id: 's1' })).toThrow()
  })

  it('writes a draft without choosing its owner', () => {
    const columns = fromPushDraft({
      appSlug: 'aligner',
      endpoint: 'https://web.push.apple.com/a',
      keys: { p256dh: 'p', auth: 'a' },
      userAgent: 'iPhone',
    })
    expect(columns).toEqual({
      app_slug: 'aligner',
      endpoint: 'https://web.push.apple.com/a',
      p256dh: 'p',
      auth: 'a',
      user_agent: 'iPhone',
    })
    expect(columns).not.toHaveProperty('owner_id')
  })

  it('marks a row deleted with who and when', () => {
    expect(pushSoftDeleteColumns('u1', new Date('2026-12-14T10:00:00.000Z'))).toEqual({
      is_deleted: true,
      deleted_at: '2026-12-14T10:00:00.000Z',
      deleted_by: 'u1',
    })
  })
})
