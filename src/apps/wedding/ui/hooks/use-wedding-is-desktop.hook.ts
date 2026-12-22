'use client'

import { useSyncExternalStore } from 'react'

const QUERY = '(min-width: 1024px)'

// Without matchMedia, or with a test runner's that matches nothing, it counts as a phone, so the
// phone tests stay as they are.
const media = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(QUERY)
    : undefined

const subscribe = (listener: () => void) => {
  const list = media()
  list?.addEventListener('change', listener)
  return () => list?.removeEventListener('change', listener)
}

/** Whether the window is wide enough for the desktop layouts (ADR-0021). */
export const useWeddingIsDesktop = () =>
  useSyncExternalStore(
    subscribe,
    () => media()?.matches ?? false,
    () => false,
  )
