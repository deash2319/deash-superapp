import { useSyncExternalStore } from 'react'

const TICK_MS = 60_000

// Read lazily, so nothing touches the clock while the server prerenders.
let now: Date | undefined
const listeners = new Set<() => void>()
let timer: ReturnType<typeof setInterval> | undefined

const tick = () => {
  now = new Date()
  listeners.forEach((listener) => listener())
}

// Phones pause the timer while the app is in the background, so the clock can be hours behind
// when it comes back.
const tickWhenShown = () => {
  if (document.visibilityState === 'visible') tick()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  if (!timer) {
    timer = setInterval(tick, TICK_MS)
    document.addEventListener('visibilitychange', tickWhenShown)
  }
  // The page may have been open in the background; catch up straight away.
  tick()
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      clearInterval(timer)
      timer = undefined
      document.removeEventListener('visibilitychange', tickWhenShown)
    }
  }
}

/** The current time, read once outside rendering. */
export const readNow = () => (now ??= new Date())

/**
 * The time right now, for saving what was just tapped; the screens move on to it too. `readNow`
 * and `useAlignerNow` can be up to a minute behind, which is fine to show but not to save.
 */
export const freshNow = () => {
  tick()
  return readNow()
}

/** The current time, updated every minute so running totals keep moving. */
export const useAlignerNow = () => useSyncExternalStore(subscribe, readNow, readNow)
