'use client'

import { useState, useSyncExternalStore } from 'react'

export type AppSidebarFold = 'open' | 'folded'

/** Where this browser keeps whether the sidebar is folded. */
export const APP_SIDEBAR_KEY = 'app-sidebar'

/** The same for the open app's pages beside the slim rail, in Glass. */
export const APP_RAIL_TABS_KEY = 'app-rail-tabs'

// Below this width the sidebar starts folded, so the screen beside it keeps its room.
const WIDE_QUERY = '(min-width: 1280px)'

const wideMedia = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(WIDE_QUERY)
    : undefined

// Storage can be blocked (private windows, strict settings); then nothing is saved.
const readSaved = (key: string): AppSidebarFold | null => {
  try {
    const saved = window.localStorage.getItem(key)
    return saved === 'open' || saved === 'folded' ? saved : null
  } catch {
    return null
  }
}

const save = (key: string, fold: AppSidebarFold) => {
  try {
    window.localStorage.setItem(key, fold)
  } catch {
    // Blocked storage: the choice still holds until the page is closed.
  }
}

// A browser without matchMedia counts as wide, so the sidebar starts open there.
const startingFold = (key: string): AppSidebarFold =>
  readSaved(key) ?? (wideMedia()?.matches === false ? 'folded' : 'open')

const subscribe = (listener: () => void) => {
  const list = wideMedia()
  list?.addEventListener('change', listener)
  window.addEventListener('storage', listener)
  return () => {
    list?.removeEventListener('change', listener)
    window.removeEventListener('storage', listener)
  }
}

/**
 * Whether the desktop sidebar is open or folded to icons (ADR-0021). The last choice is kept in
 * this browser under `key`; with none, it starts folded below 1280 px. The server draws it open.
 */
export const useAppSidebarFold = (key = APP_SIDEBAR_KEY) => {
  const starting = useSyncExternalStore(
    subscribe,
    () => startingFold(key),
    () => 'open' as const,
  )
  const [picked, setPicked] = useState<AppSidebarFold | null>(null)
  const fold = picked ?? starting

  const toggle = () => {
    const next = fold === 'open' ? 'folded' : 'open'
    setPicked(next)
    save(key, next)
  }

  return { fold, toggle }
}
