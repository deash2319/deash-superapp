'use client'

import { useSyncExternalStore } from 'react'

const QUERY = '(prefers-color-scheme: dark)'

// Some browsers (and the test runner) have no matchMedia; they count as light.
const media = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(QUERY)
    : undefined

const subscribe = (listener: () => void) => {
  const list = media()
  list?.addEventListener('change', listener)
  return () => list?.removeEventListener('change', listener)
}

/** Whether the phone itself is set to dark; false on the server and where nobody can tell. */
export const usePrefersDark = () =>
  useSyncExternalStore(
    subscribe,
    () => media()?.matches ?? false,
    () => false,
  )
