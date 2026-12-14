// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createWebPushSender, pushEnv } from './push'

const webPush = vi.hoisted(() => {
  class WebPushError extends Error {
    constructor(
      message: string,
      readonly statusCode: number,
    ) {
      super(message)
    }
  }
  return { sendNotification: vi.fn(), WebPushError }
})
vi.mock('web-push', () => webPush)

const subscription = {
  id: 's1',
  ownerId: 'u1',
  appSlug: 'aligner',
  endpoint: 'https://web.push.apple.com/a',
  keys: { p256dh: 'p', auth: 'a' },
}
const message = { title: 'Hi', body: 'There', url: '/aligner', tag: 'b1' }

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_VAPID_PUBLIC_KEY', 'public')
  vi.stubEnv('VAPID_PRIVATE_KEY', 'private')
  vi.stubEnv('VAPID_SUBJECT', 'mailto:someone@example.com')
  webPush.sendNotification.mockReset()
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('pushEnv', () => {
  it('reads the three VAPID settings', () => {
    expect(pushEnv()).toEqual({
      publicKey: 'public',
      privateKey: 'private',
      subject: 'mailto:someone@example.com',
    })
  })

  it.each(['NEXT_PUBLIC_VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT'])(
    'is null without %s',
    (name) => {
      vi.stubEnv(name, '')
      expect(pushEnv()).toBeNull()
      expect(createWebPushSender()).toBeNull()
    },
  )
})

describe('web push sender', () => {
  it('sends the message as JSON, signed with our keys', async () => {
    webPush.sendNotification.mockResolvedValue({ statusCode: 201 })
    expect(await createWebPushSender()?.(subscription, message)).toBe('sent')
    expect(webPush.sendNotification).toHaveBeenCalledWith(
      { endpoint: subscription.endpoint, keys: subscription.keys },
      JSON.stringify(message),
      expect.objectContaining({
        vapidDetails: {
          subject: 'mailto:someone@example.com',
          publicKey: 'public',
          privateKey: 'private',
        },
        urgency: 'high',
      }),
    )
  })

  it.each([404, 410])('says a phone is gone on %i', async (status) => {
    webPush.sendNotification.mockRejectedValue(new webPush.WebPushError('gone', status))
    expect(await createWebPushSender()?.(subscription, message)).toBe('gone')
  })

  it('reports other failures without logging the address', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    webPush.sendNotification.mockRejectedValue(new webPush.WebPushError('busy', 429))
    expect(await createWebPushSender()?.(subscription, message)).toBe('failed')
    webPush.sendNotification.mockRejectedValue(new Error('socket'))
    expect(await createWebPushSender()?.(subscription, message)).toBe('failed')
    expect(log.mock.calls.flat().join(' ')).not.toContain(subscription.endpoint)
  })
})
