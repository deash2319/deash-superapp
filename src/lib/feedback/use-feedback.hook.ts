'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { supabaseEnv } from '@/lib/supabase/env'
import { moveBrowserNotes } from './feedback-browser-notes'
import * as actions from './feedback.actions'
import { createMockFeedbackContainer, type FeedbackMockStart } from './feedback.container'
import {
  createFeedbackStore,
  type FeedbackSource,
  type FeedbackState,
  type FeedbackStore,
} from './feedback.store'

/** The use cases as the browser sees them: each one a server action on `core.feedback`. */
export const liveFeedback = {
  list: actions.listNotes,
  add: actions.addNote,
  setStatus: actions.setStatus,
  edit: actions.edit,
  remove: actions.remove,
  restore: actions.restore,
  importNotes: actions.importNotes,
}

// The key of the hub's store, which holds every app's notes.
const ALL_APPS = ''

// Saved notes when Supabase is set up; sample notes for local work without it (ADR-0007).
// Every store on the page shares one sample source, so a note closed on the hub is closed in
// the app's Settings too.
let sampleSource: FeedbackSource | null = null
const pickSource = (): FeedbackSource | null =>
  sampleSource ??
  (supabaseEnv() ? null : (sampleSource = createMockFeedbackContainer('sample', new Date())))

// Moving notes kept in this browser happens once per page, before the first store reads.
let moved: Promise<unknown> | null = null
const moveOnce = () => (moved ??= moveBrowserNotes(window.localStorage, liveFeedback.importNotes))

const createBrowserStore = (appSlug: string) => {
  const scope = appSlug === ALL_APPS ? {} : { appSlug }
  const sample = pickSource()
  return sample
    ? createFeedbackStore(sample, { scope })
    : createFeedbackStore(liveFeedback, { scope, beforeFirstLoad: moveOnce })
}

const browserStores = new Map<string, FeedbackStore>()

/**
 * One store per list on the page: the hub's holds every app's notes, an app's Settings holds
 * that app's only, so it never asks for the others.
 */
export const getFeedbackStore = (appSlug: string = ALL_APPS) => {
  let store = browserStores.get(appSlug)
  if (!store) {
    store = createBrowserStore(appSlug)
    browserStores.set(appSlug, store)
  }
  return store
}

/** Tests: starts every store again on the sample notes, or on none. Returns the hub's store. */
export const startSampleFeedback = (start: FeedbackMockStart) => {
  sampleSource = createMockFeedbackContainer(start, new Date())
  browserStores.clear()
  return getFeedbackStore()
}

const LOADING: FeedbackState = { notes: null, hasFailed: false }
const getServerSnapshot = () => LOADING

/**
 * The household's notes, or null while loading (and on the server), and whether reading failed.
 * Give an app's slug for that app's notes only; leave it out for every app's.
 */
export const useFeedback = (appSlug: string = ALL_APPS) => {
  useEffect(() => {
    const store = getFeedbackStore(appSlug)
    // Opening the screen again reads again, so a note changed elsewhere on the page shows.
    if (store.getSnapshot().notes !== null) void store.reload()
    // Coming back to the app reads again, so a note written on the other phone shows up.
    const onVisible = () => {
      if (document.visibilityState === 'visible') void store.reload()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [appSlug])
  return useSyncExternalStore(
    (listener) => getFeedbackStore(appSlug).subscribe(listener),
    () => getFeedbackStore(appSlug).getSnapshot(),
    getServerSnapshot,
  )
}
