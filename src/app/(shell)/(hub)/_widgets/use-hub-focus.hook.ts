'use client'

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import {
  FOCUS_KEY,
  focusLeft,
  focusPhase,
  parseFocus,
  pauseFocus,
  resetFocus,
  startFocus,
  type Focus,
} from './hub-focus'

const TICK_MS = 250

// Kept here too, so the timer still runs where storage is switched off.
let kept: string | null = null
const listeners = new Set<() => void>()

const read = () => {
  try {
    return window.localStorage.getItem(FOCUS_KEY) ?? kept
  } catch {
    return kept
  }
}
const write = (focus: Focus) => {
  kept = JSON.stringify(focus)
  try {
    window.localStorage.setItem(FOCUS_KEY, kept)
  } catch {
    // Storage is off: it runs until the page is closed.
  }
  listeners.forEach((listener) => listener())
}
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  // Another tab started or stopped it.
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

/** The focus timer of this browser: it carries on while you are on another page, or away. */
export const useHubFocus = () => {
  const saved = useSyncExternalStore(subscribe, read, () => null)
  const focus = useMemo(() => parseFocus(saved), [saved])
  const [now, setNow] = useState(() => Date.now())
  const phase = focusPhase(focus, now)
  const isCounting = phase === 'running'

  useEffect(() => {
    if (!isCounting) return
    const timer = setInterval(() => setNow(Date.now()), TICK_MS)
    return () => clearInterval(timer)
  }, [isCounting])

  const change = (update: (focus: Focus, now: number) => Focus) => {
    const at = Date.now()
    setNow(at)
    write(update(focus, at))
  }

  return {
    phase,
    minutes: focus.minutes,
    leftMs: focusLeft(focus, now),
    start: () => change(startFocus),
    pause: () => change(pauseFocus),
    reset: () => change(resetFocus),
    setMinutes: (minutes: number) => change((current) => ({ ...resetFocus(current), minutes })),
  }
}
