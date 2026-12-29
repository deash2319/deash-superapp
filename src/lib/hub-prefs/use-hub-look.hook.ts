'use client'

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import type { Result } from '@/lib/result'
import { applyLook, readStoredLook, storeLook } from './hub-look-browser'
import {
  DEFAULT_LOOK,
  LAPTOP_QUERY,
  styleOn,
  type HubLook,
  type HubLookChange,
  type HubPrefsError,
  type HubScreen,
} from './hub-prefs.entity'

const media = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(LAPTOP_QUERY)
    : undefined

const subscribeToWidth = (listener: () => void) => {
  const list = media()
  list?.addEventListener('change', listener)
  return () => list?.removeEventListener('change', listener)
}

/**
 * Which screen the window counts as; null until the browser has said, since the server and the
 * first render after it cannot know. An effect must wait for the answer: acting on a guess would
 * treat every phone as a laptop for a moment on each load.
 */
export const useShownScreen = () =>
  useSyncExternalStore<HubScreen | null>(
    subscribeToWidth,
    () => ((media()?.matches ?? true) ? 'laptop' : 'phone'),
    () => null,
  )

/** Whether the window is a laptop's, for drawing. True where nobody can tell. */
export const useIsLaptop = () => useShownScreen() !== 'phone'

// Reading `localStorage` throws when storage is switched off (private browsing).
const browserStorage = () => {
  try {
    return window.localStorage
  } catch {
    return undefined
  }
}

// useSyncExternalStore needs the same object back while nothing changed.
let current: HubLook | null = null
let saving = 0
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
const snapshot = () => (current ??= readStoredLook(browserStorage()))
const keep = (look: HubLook) => {
  current = look
  storeLook(browserStorage(), look)
  applyLook(document.documentElement, look, media()?.matches ?? true)
  listeners.forEach((listener) => listener())
}

const isSame = (a: HubLook, b: HubLook) =>
  a.laptopStyle === b.laptopStyle &&
  a.phoneStyle === b.phoneStyle &&
  a.backdrop === b.backdrop &&
  a.effect === b.effect

/** How the hub looks, from this browser's copy; every screen showing it follows a change. */
export const useHubLook = () => useSyncExternalStore(subscribe, snapshot, () => DEFAULT_LOOK)

/** Whether Glass is on for the screen this window counts as (ADR-0026). */
export const useIsGlass = () => {
  const look = useHubLook()
  const isLaptop = useIsLaptop()
  return styleOn(look, isLaptop ? 'laptop' : 'phone') === 'glass'
}

/**
 * Keeps the page and this browser's copy in step: with the saved look once the server has read it
 * (it wins, unless a choice made here is still being saved), and with the window's width.
 */
export const useKeepHubLook = (saved: HubLook | null) => {
  const shown = useShownScreen()
  useEffect(() => {
    if (saved && saving === 0 && !isSame(saved, snapshot())) keep(saved)
  }, [saved])
  useEffect(() => {
    if (shown) applyLook(document.documentElement, snapshot(), shown === 'laptop')
  }, [shown])
}

export type SaveHubLook = (change: HubLookChange) => Promise<Result<null, HubPrefsError>>

/** Changes the look here at once, then saves it for the person's other devices. */
export const useChooseHubLook = (save: SaveHubLook) => {
  const [hasFailed, setHasFailed] = useState(false)
  const choose = useCallback(
    async (change: HubLookChange) => {
      setHasFailed(false)
      keep({ ...snapshot(), ...change })
      saving += 1
      const result = await save(change).catch(() => null)
      saving -= 1
      if (!result?.ok) setHasFailed(true)
    },
    [save],
  )
  return { choose, hasFailed }
}

/** Forgets what was read, for tests that start with a different browser copy. */
export const resetHubLook = () => {
  current = null
  saving = 0
}
