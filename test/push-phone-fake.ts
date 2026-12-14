import { vi } from 'vitest'
import type { PushBrowser } from '@/lib/push/push-browser'

type FakePhoneOptions = {
  permission?: NotificationPermission
  /** What the permission question answers when asked. */
  answer?: NotificationPermission
  subscribed?: boolean
  userAgent?: string
  hasPush?: boolean
  installed?: boolean
}

/** A stand-in phone for push tests: a service worker container, push manager and permission. */
export const createFakePhone = ({
  permission = 'default',
  answer = 'granted',
  subscribed = false,
  userAgent = 'Mozilla/5.0 (iPhone)',
  hasPush = true,
  installed = true,
}: FakePhoneOptions = {}) => {
  const state = { permission, subscription: null as PushSubscription | null }
  const makeSubscription = (endpoint: string) =>
    ({
      endpoint,
      toJSON: () => ({ endpoint, keys: { p256dh: 'p256dh-key', auth: 'auth-key' } }),
      unsubscribe: vi.fn(async () => {
        state.subscription = null
        return true
      }),
    }) as unknown as PushSubscription
  if (subscribed) state.subscription = makeSubscription('https://web.push.apple.com/existing')

  const pushManager = {
    getSubscription: vi.fn(async () => state.subscription),
    subscribe: vi.fn(async () => {
      state.subscription = makeSubscription('https://web.push.apple.com/new')
      return state.subscription
    }),
  }
  const registration = { active: {}, pushManager } as unknown as ServiceWorkerRegistration
  const serviceWorker = {
    register: vi.fn(async () => registration),
    getRegistration: vi.fn(async () => (state.subscription ? registration : undefined)),
  }
  const Notification = {
    get permission() {
      return state.permission
    },
    requestPermission: vi.fn(async () => {
      state.permission = answer
      return answer
    }),
  } as unknown as PushBrowser['Notification']

  const browser: PushBrowser = {
    navigator: (hasPush ? { userAgent, serviceWorker } : { userAgent }) as unknown as Navigator,
    Notification: hasPush ? Notification : undefined,
    PushManager: hasPush ? {} : undefined,
    matchMedia: () => ({ matches: installed }),
  }
  return { browser, state, pushManager, serviceWorker }
}
