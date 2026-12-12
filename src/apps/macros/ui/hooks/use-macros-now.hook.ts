import { useSyncExternalStore } from 'react'
import { toDateKey } from '../../domain/macros-day.entity'

const TICK_MS = 60_000

// Read lazily, so nothing touches the clock while the server prerenders.
let today: string | undefined
const listeners = new Set<() => void>()
let timer: ReturnType<typeof setInterval> | undefined

const tick = () => {
  const next = toDateKey(new Date())
  if (next === today) return
  today = next
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  if (!timer) timer = setInterval(tick, TICK_MS)
  // The page may have been open overnight; catch up straight away.
  tick()
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      clearInterval(timer)
      timer = undefined
    }
  }
}

/** Today's date key, read once outside rendering. */
export const readToday = () => (today ??= toDateKey(new Date()))

/** Today's date key, which moves on at midnight while the app is open. */
export const useMacrosToday = () => useSyncExternalStore(subscribe, readToday, readToday)
