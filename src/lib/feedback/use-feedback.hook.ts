'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { supabaseEnv } from '@/lib/supabase/env'
import { moveBrowserNotes } from './feedback-browser-notes'
import * as actions from './feedback.actions'
import { createMockFeedbackContainer, type FeedbackMockStart } from './feedback.container'
import { createFeedbackStore, type FeedbackState, type FeedbackStore } from './feedback.store'

/** The use cases as the browser sees them: each one a server action on `core.feedback`. */
export const liveFeedback = {
  list: actions.listNotes,
  add: actions.addNote,
  setStatus: actions.setStatus,
  remove: actions.remove,
  restore: actions.restore,
  importNotes: actions.importNotes,
}

// Saved notes when Supabase is set up; sample notes for local work without it (ADR-0007).
const createBrowserStore = () =>
  supabaseEnv()
    ? createFeedbackStore(liveFeedback, {
        beforeFirstLoad: () => moveBrowserNotes(window.localStorage, liveFeedback.importNotes),
      })
    : createFeedbackStore(createMockFeedbackContainer('sample', new Date()))

let browserStore: FeedbackStore | null = null

/** One store per page, shared by the app's Settings and the hub list. */
export const getFeedbackStore = () => {
  browserStore ??= createBrowserStore()
  return browserStore
}

/** Tests: starts the page's store again on the sample notes, or on none. */
export const startSampleFeedback = (start: FeedbackMockStart) => {
  browserStore = createFeedbackStore(createMockFeedbackContainer(start, new Date()))
  return browserStore
}

const LOADING: FeedbackState = { notes: null, hasFailed: false }

const subscribe = (listener: () => void) => getFeedbackStore().subscribe(listener)
const getSnapshot = () => getFeedbackStore().getSnapshot()
const getServerSnapshot = () => LOADING

/** The household's notes, or null while loading (and on the server), and whether reading failed. */
export const useFeedback = () => {
  useEffect(() => {
    // Coming back to the app reads again, so a note written on the other phone shows up.
    const onVisible = () => {
      if (document.visibilityState === 'visible') void getFeedbackStore().reload()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
