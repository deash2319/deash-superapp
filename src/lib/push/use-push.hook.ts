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
      if (!publicKey) return 'not-configured'
      const phone = browser()
      const support = pushSupport(phone)
      if (support !== 'supported') return support
      if (phone.Notification?.permission === 'denied') return 'blocked'
      const subscription = await findPushSubscription(phone, appSlug)
      if (!subscription) return 'off'
      await server.save(toPushDraft(appSlug, subscription, phone.navigator.userAgent))
      return 'on'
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
