'use client'

import { useEffect, useSyncExternalStore } from 'react'

let shown = 0
const listeners = new Set<() => void>()
const change = (by: 1 | -1) => {
  shown += by
  listeners.forEach((listener) => listener())
}
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * Says that a screen which can be in Glass is showing: the hub's, or an app's. Going from one to
 * the other happens in one step, so the scene behind them carries on (ADR-0026).
 */
export const useGlassGround = () => {
  useEffect(() => {
    change(1)
    return () => change(-1)
  }, [])
}

/** Whether such a screen is showing. Sign-in and the guest page have none. */
export const useHasGlassGround = () =>
  useSyncExternalStore(
    subscribe,
    () => shown > 0,
    () => false,
  )
