import { useSyncExternalStore } from 'react'

// Next's `useSearchParams`, for tests of screens that keep where they are in the address with
// `history.pushState`. Use with `vi.mock('next/navigation', () => import('…/test/next-navigation'))`.

const listeners = new Set<() => void>()

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  window.addEventListener('popstate', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('popstate', listener)
  }
}

const pushState = window.history.pushState.bind(window.history)
window.history.pushState = (...change) => {
  pushState(...change)
  for (const listener of listeners) listener()
}

export const useSearchParams = () =>
  new URLSearchParams(useSyncExternalStore(subscribe, () => window.location.search))
