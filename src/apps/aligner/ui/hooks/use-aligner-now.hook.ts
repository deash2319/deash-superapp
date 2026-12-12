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

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  if (!timer) timer = setInterval(tick, TICK_MS)
  // The page may have been open in the background; catch up straight away.
  tick()
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      clearInterval(timer)
      timer = undefined
    }
  }
}

/** The current time, read once outside rendering. */
export const readNow = () => (now ??= new Date())

/** The current time, updated every minute so running totals keep moving. */
export const useAlignerNow = () => useSyncExternalStore(subscribe, readNow, readNow)
