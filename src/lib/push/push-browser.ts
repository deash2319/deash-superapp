import type { Result } from '@/lib/result'
import type { PushSubscriptionDraft } from './push.entity'

/** The service worker that shows notifications (`public/push-sw.js`). */
export const PUSH_WORKER_PATH = '/push-sw.js'

/**
 * Each mini-app registers the worker for its own address, so it belongs to the app's own
 * home-screen icon: on iPhone every installed icon is a separate web app with its own
 * notifications switch.
 */
export const pushScope = (appSlug: string) => `/${appSlug}`

/** What this phone can do: notifications, notifications after installing, or none. */
export type PushSupport = 'supported' | 'needs-install' | 'unsupported'

/** The browser pieces push uses, passed in so tests can stand in for a phone. */
export type PushBrowser = {
  navigator: Navigator
  /** Missing on browsers without notifications (iPhone Safari outside an installed app). */
  Notification?: Pick<typeof Notification, 'permission' | 'requestPermission'>
  PushManager?: unknown
  matchMedia?: (query: string) => { matches: boolean }
}

export const realBrowser = (): PushBrowser => ({
  navigator: window.navigator,
  Notification: 'Notification' in window ? window.Notification : undefined,
  PushManager: 'PushManager' in window ? window.PushManager : undefined,
  matchMedia: window.matchMedia?.bind(window),
})

const isInstalled = (browser: PushBrowser) =>
  browser.matchMedia?.('(display-mode: standalone)').matches === true ||
  (browser.navigator as Navigator & { standalone?: boolean }).standalone === true

const isApplePhone = (browser: PushBrowser) => /iPhone|iPad|iPod/.test(browser.navigator.userAgent)

/**
 * iPhone Safari only offers notifications to a web app opened from its Home Screen icon
 * (iOS 16.4 and later), so there the answer is "install first".
 */
export const pushSupport = (browser: PushBrowser): PushSupport => {
  const hasApis =
    'serviceWorker' in browser.navigator &&
    browser.PushManager !== undefined &&
    browser.Notification !== undefined
  if (hasApis) return 'supported'
  if (isApplePhone(browser) && !isInstalled(browser)) return 'needs-install'
  return 'unsupported'
}

/** The VAPID public key (URL-safe base64, as `web-push` prints it) as the bytes browsers take. */
export const toApplicationServerKey = (base64url: string) => {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/')
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')
  const binary = atob(padded)
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

const registrationFor = (browser: PushBrowser, appSlug: string) =>
  browser.navigator.serviceWorker.getRegistration(pushScope(appSlug))

/** The phone's current subscription for the app, or null when notifications are off. */
export const findPushSubscription = async (browser: PushBrowser, appSlug: string) => {
  const registration = await registrationFor(browser, appSlug)
  return registration ? registration.pushManager.getSubscription() : null
}

/** Resolves once the worker is running: browsers refuse to subscribe before that. */
export const whenActive = (registration: ServiceWorkerRegistration) =>
  new Promise<void>((resolve) => {
    const worker = registration.installing ?? registration.waiting
    if (registration.active || !worker) {
      resolve()
      return
    }
    const onChange = () => {
      if (worker.state !== 'activated') return
      worker.removeEventListener('statechange', onChange)
      resolve()
    }
    worker.addEventListener('statechange', onChange)
  })

/** What the server keeps of a browser subscription. */
export const toPushDraft = (
  appSlug: string,
  subscription: PushSubscription,
  userAgent: string | null,
): PushSubscriptionDraft => {
  const json = subscription.toJSON()
  return {
    appSlug,
    endpoint: subscription.endpoint,
    keys: { p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '' },
    userAgent: userAgent ? userAgent.slice(0, 500) : null,
  }
}

/** Why turning notifications on stopped: the person said no, or closed the question. */
export type PushSubscribeError = 'blocked' | 'dismissed'

/**
 * Asks for permission, registers the worker for the app and subscribes this phone.
 * Permission is asked first, while the tap that started it still counts: Safari only shows
 * the question in direct response to a tap.
 */
export const subscribeToPush = async (
  browser: PushBrowser,
  appSlug: string,
  publicKey: string,
): Promise<Result<PushSubscriptionDraft, PushSubscribeError>> => {
  const permission = await browser.Notification?.requestPermission()
  if (permission === 'denied') return { ok: false, error: 'blocked' }
  if (permission !== 'granted') return { ok: false, error: 'dismissed' }

  const registration = await browser.navigator.serviceWorker.register(PUSH_WORKER_PATH, {
    scope: pushScope(appSlug),
  })
  await whenActive(registration)
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: toApplicationServerKey(publicKey),
    }))
  return { ok: true, value: toPushDraft(appSlug, subscription, browser.navigator.userAgent) }
}

/** Unsubscribes this phone; returns the address it had, so the server can forget it too. */
export const unsubscribeFromPush = async (browser: PushBrowser, appSlug: string) => {
  const subscription = await findPushSubscription(browser, appSlug)
  if (!subscription) return null
  const { endpoint } = subscription
  await subscription.unsubscribe()
  return endpoint
}
