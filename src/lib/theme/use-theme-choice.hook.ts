'use client'

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import type { Result } from '@/lib/result'
import { applyTheme, readStoredTheme, storeTheme } from './theme-browser'
import type { ThemeChoice, ThemeError } from './theme.entity'

/** The server side of the choice (`theme.actions.ts`); tests pass a stand-in. */
export type ThemeServer = {
  load: (appSlug: string) => Promise<Result<ThemeChoice | null, ThemeError>>
  save: (appSlug: string, choice: ThemeChoice) => Promise<Result<null, ThemeError>>
}

const SAVE_FAILED =
  "This phone switched, but saving it for your other devices didn't work. Try again."

// Storage can be switched off (private browsing), and reading `localStorage` then throws.
const phoneStorage = () => {
  try {
    return window.localStorage
  } catch {
    return undefined
  }
}

// Screens showing the choice re-read this phone's copy whenever it changes.
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
const keep = (slug: string, choice: ThemeChoice) => {
  storeTheme(phoneStorage(), slug, choice)
  applyTheme(document.documentElement, choice)
  listeners.forEach((listener) => listener())
}

/**
 * One app's light/dark choice for the signed-in person. The phone keeps a copy so the page opens
 * in the right colours (the root layout's boot script reads it); the server keeps the choice
 * across their devices, and wins when the two differ, unless they just picked here.
 */
export const useThemeChoice = ({
  slug,
  server,
  initial,
}: {
  slug: string
  server: ThemeServer
  /**
   * The saved choice, already read on the server (`AppFrame`, ADR-0015): no load call is made.
   * null means nothing is saved, so this phone's copy stands; leave it out to load as before.
   */
  initial?: ThemeChoice | null
}) => {
  const choice = useSyncExternalStore(
    subscribe,
    () => readStoredTheme(phoneStorage(), slug),
    () => 'system' as const,
  )
  const [error, setError] = useState<string | null>(null)
  const picked = useRef(false)

  // Before paint: after moving between apps in the page, show this app's choice, not the last one's.
  useLayoutEffect(() => {
    applyTheme(document.documentElement, readStoredTheme(phoneStorage(), slug))
  }, [slug])

  useEffect(() => {
    let cancelled = false
    picked.current = false
    if (initial !== undefined) {
      if (initial !== null && initial !== readStoredTheme(phoneStorage(), slug)) keep(slug, initial)
      return
    }
    server
      .load(slug)
      .then((result) => {
        if (cancelled || picked.current || !result.ok || result.value === null) return
        if (result.value !== readStoredTheme(phoneStorage(), slug)) keep(slug, result.value)
      })
      .catch(() => {
        // Offline or signed out: this phone's copy stands.
      })
    return () => {
      cancelled = true
    }
  }, [slug, server, initial])

  const choose = useCallback(
    async (next: ThemeChoice) => {
      picked.current = true
      setError(null)
      keep(slug, next)
      const result = await server.save(slug, next).catch(() => null)
      if (!result?.ok) setError(SAVE_FAILED)
    },
    [slug, server],
  )

  return { choice, choose, error }
}
