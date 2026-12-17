'use client'

import { useCallback, useEffect, useState } from 'react'
import type { Result } from '@/lib/result'
import {
  findPushSubscription,
  pushSupport,
  realBrowser,
  subscribeToPush,
  toPushDraft,
  unsubscribeFromPush,
  type PushBrowser,
} from './push-browser'
import type { PushError, PushSubscriptionDraft } from './push.entity'

/** Where notifications stand on this phone for one app. */
export type PushStatus =
  'checking' | 'not-configured' | 'unsupported' | 'needs-install' | 'blocked' | 'off' | 'on'

/** The server side of turning notifications on and off (`push.actions.ts`). */
export type PushServer = {
  save: (draft: PushSubscriptionDraft) => Promise<Result<null, PushError>>
  remove: (endpoint: string) => Promise<Result<null, PushError>>
}

type UsePushOptions = {
  appSlug: string
  /** NEXT_PUBLIC_VAPID_PUBLIC_KEY; missing until the keys are added in Vercel. */
  publicKey: string | undefined
  server: PushServer
  /** The phone's browser; tests pass a stand-in. */
  browser?: () => PushBrowser
}

const SAVE_FAILED = "This phone allowed notifications, but saving it didn't work. Try again."
const FAILED = "That didn't work. Try again."

/**
 * Where notifications stand on this phone for one app, and its subscription when they are on.
 * Reads only: nothing is saved, so screens can ask without touching the server.
 */
export const checkPush = async (
  phone: PushBrowser,
  appSlug: string,
  publicKey: string | undefined,
): Promise<{ status: PushStatus; subscription: PushSubscription | null }> => {
  if (!publicKey) return { status: 'not-configured', subscription: null }
  const support = pushSupport(phone)
  if (support !== 'supported') return { status: support, subscription: null }
  if (phone.Notification?.permission === 'denied') return { status: 'blocked', subscription: null }
  const subscription = await findPushSubscription(phone, appSlug)
  return subscription ? { status: 'on', subscription } : { status: 'off', subscription: null }
}

type UsePushStatusOptions = {
  /** Defaults to NEXT_PUBLIC_VAPID_PUBLIC_KEY. */
  publicKey?: string
  browser?: () => PushBrowser
}

/**
 * Whether notifications for one app are on for this phone, read only, for screens that want to
 * say so (Gym's rest banner). Turning them on stays in that app's Settings.
 */
export const usePushStatus = (
  appSlug: string,
  {
    publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    browser = realBrowser,
  }: UsePushStatusOptions = {},
) => {
  const [status, setStatus] = useState<PushStatus>('checking')
  useEffect(() => {
    let cancelled = false
    checkPush(browser(), appSlug, publicKey)
      .then(({ status: next }) => next)
      .catch(() => 'off' as const)
      .then((next) => {
        if (!cancelled) setStatus(next)
      })
    return () => {
      cancelled = true
    }
  }, [appSlug, publicKey, browser])
  return status
}

/**
 * Notifications for one mini-app on this phone: what state they are in, and turning them on
 * or off. On opening it also re-saves a phone that is already on, so the server always has
 * its current keys.
 */
export const usePush = ({ appSlug, publicKey, server, browser = realBrowser }: UsePushOptions) => {
  const [status, setStatus] = useState<PushStatus>('checking')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const check = async (): Promise<PushStatus> => {
      const phone = browser()
      const { status: found, subscription } = await checkPush(phone, appSlug, publicKey)
      if (subscription) {
        await server.save(toPushDraft(appSlug, subscription, phone.navigator.userAgent))
      }
      return found
    }
    check()
      .catch(() => 'off' as const)
      .then((next) => {
        if (!cancelled) setStatus(next)
      })
    return () => {
      cancelled = true
    }
  }, [appSlug, publicKey, browser, server])

  const turnOn = useCallback(async () => {
    if (!publicKey) return
    setBusy(true)
    setError(null)
    const phone = browser()
    try {
      const subscribed = await subscribeToPush(phone, appSlug, publicKey)
      if (!subscribed.ok) {
        if (subscribed.error === 'blocked') setStatus('blocked')
        return
      }
      const saved = await server.save(subscribed.value)
      if (!saved.ok) {
        // Leave nothing half on: the phone would be subscribed with no one sending to it.
        await unsubscribeFromPush(phone, appSlug)
        setError(SAVE_FAILED)
        return
      }
      setStatus('on')
    } catch {
      setError(FAILED)
    } finally {
      setBusy(false)
    }
  }, [appSlug, publicKey, browser, server])

  const turnOff = useCallback(async () => {
    setBusy(true)
    setError(null)
    try {
      const endpoint = await unsubscribeFromPush(browser(), appSlug)
      if (endpoint) await server.remove(endpoint)
      setStatus('off')
    } catch {
      setError(FAILED)
    } finally {
      setBusy(false)
    }
  }, [appSlug, browser, server])

  return { status, busy, error, turnOn, turnOff }
}
