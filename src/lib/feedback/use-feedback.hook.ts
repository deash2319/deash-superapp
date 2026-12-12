'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { FEEDBACK_STORAGE_KEY, createFeedbackStore, type FeedbackStore } from './feedback.store'

let browserStore: FeedbackStore | null = null

/** One store per page, shared by the app's Settings entry and the hub list. */
export const getFeedbackStore = () => {
  browserStore ??= createFeedbackStore({ storage: window.localStorage })
  return browserStore
}

const subscribe = (listener: () => void) => getFeedbackStore().subscribe(listener)
const getSnapshot = () => getFeedbackStore().getSnapshot()
const getServerSnapshot = () => null

/** Every live note, or null while loading (and on the server, where there is no browser). */
export const useFeedbackNotes = () => {
  useEffect(() => {
    // Another tab or another installed app may have written a note.
    const onStorage = (event: StorageEvent) => {
      if (event.key === FEEDBACK_STORAGE_KEY) void getFeedbackStore().reload()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
