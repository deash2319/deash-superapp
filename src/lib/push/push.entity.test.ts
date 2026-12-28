import { describe, expect, it } from 'vitest'
import {
  emptyTally,
  pushEndpointSchema,
  pushMessageSchema,
  pushSubscriptionDraftSchema,
} from './push.entity'

const draft = {
  appSlug: 'aligner',
  endpoint: 'https://web.push.apple.com/abc',
  keys: { p256dh: 'p', auth: 'a' },
}

describe('push subscription draft', () => {
  it('accepts what a phone hands over, with no device name by default', () => {
    expect(pushSubscriptionDraftSchema.parse(draft)).toEqual({ ...draft, userAgent: null })
  })

  it.each([
    ['a plain http address', { ...draft, endpoint: 'http://web.push.apple.com/abc' }],
    ['an address with spaces', { ...draft, endpoint: 'https://a b' }],
    ['a made-up slug', { ...draft, appSlug: 'Aligner' }],
    ['a missing key', { ...draft, keys: { p256dh: '', auth: 'a' } }],
  ])('refuses %s', (_, value) => {
    expect(pushSubscriptionDraftSchema.safeParse(value).success).toBe(false)
  })

  it('caps the address length like the database', () => {
    expect(pushEndpointSchema.safeParse(`https://${'a'.repeat(1000)}`).success).toBe(false)
  })
})

describe('push message', () => {
  it('accepts a title, body, path and tag', () => {
    const message = { title: 'Hi', body: 'There', url: '/aligner', tag: 'out-1' }
    expect(pushMessageSchema.parse(message)).toEqual(message)
  })

  it.each([
    ['a link to another site', { title: 'Hi', body: '', url: 'https://evil.example' }],
    ['a protocol-relative link', { title: 'Hi', body: '', url: '//evil.example' }],
    ['a blank title', { title: '  ', body: '', url: '/aligner' }],
    ['a tag with spaces', { title: 'Hi', body: '', url: '/aligner', tag: 'a b' }],
  ])('refuses %s', (_, value) => {
    expect(pushMessageSchema.safeParse(value).success).toBe(false)
  })
})

describe('emptyTally', () => {
  it('starts every count at zero', () => {
    expect(emptyTally()).toEqual({ sent: 0, gone: 0, failed: 0 })
  })
})
