import { describe, expect, it, vi } from 'vitest'
import {
  findPushSubscription,
  pushScope,
  pushSupport,
  subscribeToPush,
  toApplicationServerKey,
  toPushDraft,
  unsubscribeFromPush,
  whenActive,
} from './push-browser'
import { createFakePhone } from '../../../test/push-phone-fake'

describe('pushScope', () => {
  it("is the app's own address", () => {
    expect(pushScope('aligner')).toBe('/aligner')
  })
})

describe('pushSupport', () => {
  it('is supported where the browser has push', () => {
    expect(pushSupport(createFakePhone().browser)).toBe('supported')
  })

  it('asks iPhone Safari to install the app first', () => {
    const { browser } = createFakePhone({ hasPush: false, installed: false })
    expect(pushSupport(browser)).toBe('needs-install')
  })

  it('is unsupported on an installed iPhone app without push (older iOS)', () => {
    const { browser } = createFakePhone({ hasPush: false, installed: true })
    expect(pushSupport(browser)).toBe('unsupported')
  })

  it('is unsupported on other browsers without push', () => {
    const { browser } = createFakePhone({ hasPush: false, userAgent: 'Firefox', installed: false })
    expect(pushSupport(browser)).toBe('unsupported')
  })
})

describe('toApplicationServerKey', () => {
  it('turns URL-safe base64 into bytes, padding as needed', () => {
    expect(Array.from(toApplicationServerKey('-_8'))).toEqual([0xfb, 0xff])
    expect(Array.from(toApplicationServerKey('AQID'))).toEqual([1, 2, 3])
  })
})

describe('whenActive', () => {
  it('resolves at once for a running worker', async () => {
    await expect(
      whenActive({ active: {}, installing: null, waiting: null } as never),
    ).resolves.toBeUndefined()
  })

  it('waits for an installing worker to activate', async () => {
    let listener = () => {}
    const worker = {
      state: 'installing',
      addEventListener: (_: string, fn: () => void) => {
        listener = fn
      },
      removeEventListener: vi.fn(),
    }
    let done = false
    const waiting = whenActive({ active: null, installing: worker, waiting: null } as never).then(
      () => {
        done = true
      },
    )
    listener()
    await Promise.resolve()
    expect(done).toBe(false)
    worker.state = 'activated'
    listener()
    await waiting
    expect(done).toBe(true)
  })
})

describe('toPushDraft', () => {
  it('keeps the address, keys and a short device name', () => {
    const subscription = {
      endpoint: 'https://e.example/1',
      toJSON: () => ({ keys: { p256dh: 'p', auth: 'a' } }),
    } as unknown as PushSubscription
    expect(toPushDraft('aligner', subscription, 'x'.repeat(600))).toEqual({
      appSlug: 'aligner',
      endpoint: 'https://e.example/1',
      keys: { p256dh: 'p', auth: 'a' },
      userAgent: 'x'.repeat(500),
    })
  })
})

describe('subscribeToPush', () => {
  it('asks first, then registers the worker for the app and subscribes', async () => {
    const phone = createFakePhone()
    const result = await subscribeToPush(phone.browser, 'aligner', 'AQID')
    expect(result).toEqual({
      ok: true,
      value: {
        appSlug: 'aligner',
        endpoint: 'https://web.push.apple.com/new',
        keys: { p256dh: 'p256dh-key', auth: 'auth-key' },
        userAgent: 'Mozilla/5.0 (iPhone)',
      },
    })
    expect(phone.serviceWorker.register).toHaveBeenCalledWith('/push-sw.js', { scope: '/aligner' })
    expect(phone.pushManager.subscribe).toHaveBeenCalledWith({
      userVisibleOnly: true,
      applicationServerKey: new Uint8Array([1, 2, 3]),
    })
  })

  it('reuses a subscription the phone already has', async () => {
    const phone = createFakePhone({ subscribed: true })
    const result = await subscribeToPush(phone.browser, 'aligner', 'AQID')
    expect(result.ok && result.value.endpoint).toBe('https://web.push.apple.com/existing')
    expect(phone.pushManager.subscribe).not.toHaveBeenCalled()
  })

  it.each([
    ['denied', 'blocked'],
    ['default', 'dismissed'],
  ] as const)('stops when the person answers %s', async (answer, error) => {
    const phone = createFakePhone({ answer })
    expect(await subscribeToPush(phone.browser, 'aligner', 'AQID')).toEqual({ ok: false, error })
    expect(phone.serviceWorker.register).not.toHaveBeenCalled()
  })
})

describe('finding and removing a subscription', () => {
  it('finds nothing on a phone that never subscribed', async () => {
    expect(await findPushSubscription(createFakePhone().browser, 'aligner')).toBeNull()
    expect(await unsubscribeFromPush(createFakePhone().browser, 'aligner')).toBeNull()
  })

  it('unsubscribes and hands back the old address', async () => {
    const phone = createFakePhone({ subscribed: true })
    expect(await unsubscribeFromPush(phone.browser, 'aligner')).toBe(
      'https://web.push.apple.com/existing',
    )
    expect(phone.state.subscription).toBeNull()
  })
})
