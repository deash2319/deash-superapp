'use client'

import { useCallback, useSyncExternalStore } from 'react'

// Without matchMedia, or with a test runner's that matches nothing, a window counts as narrow, so
// the phone tests stay as they are.
const media = (px: number) =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(`(min-width: ${px}px)`)
    : undefined

/** Whether the window is at least this wide, following it as it is resized. */
export const useMinWidth = (px: number) => {
  const subscribe = useCallback(
    (listener: () => void) => {
      const list = media(px)
      list?.addEventListener('change', listener)
      return () => list?.removeEventListener('change', listener)
    },
    [px],
  )
  return useSyncExternalStore(
    subscribe,
    () => media(px)?.matches ?? false,
    () => false,
  )
}
