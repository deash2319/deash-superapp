'use client'

import { useState, useSyncExternalStore } from 'react'

export type AppSidebarFold = 'open' | 'folded'

/** Where this browser keeps whether the sidebar is folded. */
export const APP_SIDEBAR_KEY = 'app-sidebar'

// Below this width the sidebar starts folded, so the screen beside it keeps its room.
const WIDE_QUERY = '(min-width: 1280px)'

const wideMedia = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(WIDE_QUERY)
    : undefined

// Storage can be blocked (private windows, strict settings); then nothing is saved.
const readSaved = (): AppSidebarFold | null => {
  try {
    const saved = window.localStorage.getItem(APP_SIDEBAR_KEY)
    return saved === 'open' || saved === 'folded' ? saved : null
  } catch {
    return null
  }
}

const save = (fold: AppSidebarFold) => {
  try {
    window.localStorage.setItem(APP_SIDEBAR_KEY, fold)
  } catch {
    // Blocked storage: the choice still holds until the page is closed.
  }
}

// A browser without matchMedia counts as wide, so the sidebar starts open there.
const startingFold = (): AppSidebarFold =>
  readSaved() ?? (wideMedia()?.matches === false ? 'folded' : 'open')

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
 * this browser; with none, it starts folded below 1280 px. The server draws it open.
 */
export const useAppSidebarFold = () => {
  const starting = useSyncExternalStore(subscribe, startingFold, () => 'open' as const)
  const [picked, setPicked] = useState<AppSidebarFold | null>(null)
  const fold = picked ?? starting

  const toggle = () => {
    const next = fold === 'open' ? 'folded' : 'open'
    setPicked(next)
    save(next)
  }

  return { fold, toggle }
}
