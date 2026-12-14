'use client'

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ErrorState, LoadingState } from '@/lib/ui/states'
import { toast } from '@/lib/ui/toast'
import type { AlignerError } from '../../domain/aligner.constants'
import * as actions from '../../server/aligner.actions'
import {
  createMockAlignerContainer,
  type AlignerContainer,
  type AlignerMockStart,
  type AlignerOverview,
  type AlignerSharedOverview,
  type CheckinDraft,
} from '../../server/aligner.container'
import { readNow } from '../hooks/use-aligner-now.hook'
import {
  AlignerStoreContext,
  type AlignerAsk,
  type AlignerRun,
  type AlignerView,
} from '../hooks/use-aligner-store.hook'

const ERROR_COPY: Record<AlignerError, string> = {
  'no-treatment': 'Set up your treatment first.',
  'already-started': 'Your treatment is already set up.',
  'not-found': 'That entry is gone. Try again.',
  'invalid-input': 'Something in that entry does not look right.',
  'no-matching-photos':
    'These two weeks have no view photographed in both, so there is nothing to compare.',
  'ai-busy': 'The AI is busy right now. Try again in a minute.',
  'ai-unavailable': 'The AI could not compare these photos just now. Try again later.',
  'ai-blocked': 'The AI would not read these photos. Try two other weeks.',
}

const OFFLINE_COPY = 'Could not reach the database. Check your connection and try again.'

const VIEW_ONLY_COPY = 'This is view only, so nothing here can be changed.'

/**
 * Remembers on this phone that you chose to view someone else's progress. It only decides where
 * the app opens while you have no treatment: with one of your own, it always opens on yours.
 */
export const VIEW_STORAGE_KEY = 'aligner:view'

/** The view to open with: someone else's progress if you chose that last time, else the choice. */
export const readSavedView = (): AlignerView => {
  try {
    return window.localStorage.getItem(VIEW_STORAGE_KEY) === 'shared' ? 'shared' : 'choose'
  } catch {
    return 'choose'
  }
}

const saveView = (view: AlignerView) => {
  try {
    if (view === 'shared') window.localStorage.setItem(VIEW_STORAGE_KEY, 'shared')
    else window.localStorage.removeItem(VIEW_STORAGE_KEY)
  } catch {
    // Private browsing can refuse storage; the choice then lasts until the app closes.
  }
}

/** Your data, and someone else's in the household to view, whether or not you have your own. */
const loadOverviews = async (app: AlignerContainer) => {
  const own = await app.getOverview()
  try {
    return { own, shared: await app.getSharedOverview() }
  } catch (error) {
    // Viewing is extra: if it fails, your own treatment, or setting one up, still works.
    console.error('aligner: loading shared treatment failed', error)
    return { own, shared: null }
  }
}

/** Phone photos are several MB; this keeps a check-in small enough to send and quick to load. */
const PHOTO_MAX_SIDE = 1600
const PHOTO_QUALITY = 0.82

/** A smaller JPEG of the photo, or the photo as it was if this browser can't redraw it. */
export const shrinkPhoto = async (photo: Blob): Promise<Blob> => {
  try {
    const bitmap = await createImageBitmap(photo)
    const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const shrunk = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', PHOTO_QUALITY),
    )
    return shrunk ?? photo
  } catch {
    return photo
  }
}

/** Packs a check-in into the form `saveCheckin` reads, since files can't go in a plain object. */
export const toCheckinForm = async (draft: CheckinDraft) => {
  const form = new FormData()
  form.set('id', draft.id ?? '')
  form.set('takenOn', draft.takenOn)
  form.set('note', draft.note)
  for (const [angle, photo] of Object.entries(draft.newPhotos)) {
    form.set(`photo-${angle}`, await shrinkPhoto(photo), `${angle}.jpg`)
  }
  return form
}

/**
 * The use cases as the screens see them, each one a server action, so the same screens work on
 * saved data and on sample data. Only the check-in needs repacking on the way.
 */
export const liveAligner: AlignerContainer = {
  ...actions,
  saveCheckin: async (draft) => actions.saveCheckin(await toCheckinForm(draft)),
}

/** Where the data comes from: your saved data, or sample data in this browser (tests). */
export type AlignerSource = 'live' | AlignerMockStart

type AlignerStoreProps = {
  start: AlignerSource
  /**
   * Where to open; tests set it. The app opens on your own treatment when you have one, and
   * otherwise on the choice you saved on this phone.
   */
  view?: AlignerView
  children: ReactNode
}

const containerFor = (start: AlignerSource): AlignerContainer =>
  start === 'live' ? liveAligner : createMockAlignerContainer(start, readNow())

/**
 * Holds the app's data for every screen and runs the use cases that change it. It also holds
 * someone else's treatment in the household, which the screens only show when you switch to it.
 */
export const AlignerStore = ({ start, view: initialView, children }: AlignerStoreProps) => {
  const [app] = useState(() => containerFor(start))
  const [data, setData] = useState<AlignerOverview | null>(null)
  const [shared, setShared] = useState<AlignerSharedOverview | null>(null)
  const [view, setViewState] = useState<AlignerView>(() => initialView ?? readSavedView())
  const [hasFailed, setHasFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let isCurrent = true
    loadOverviews(app)
      .then((loaded) => {
        if (!isCurrent) return
        setData(loaded.own)
        setShared(loaded.shared)
        // Your own treatment comes first: the saved choice only matters while you have none.
        if (loaded.own.treatment && !initialView) setViewState('own')
      })
      .catch((error: unknown) => {
        console.error('aligner: loading failed', error)
        if (isCurrent) setHasFailed(true)
      })
    return () => {
      isCurrent = false
    }
  }, [app, attempt, initialView])

  const retry = () => {
    setHasFailed(false)
    setAttempt((count) => count + 1)
  }

  const store = useMemo(() => {
    if (!data) return null
    const setView = (next: AlignerView) => {
      saveView(next)
      setViewState(next)
    }
    const viewed = view === 'shared' ? shared : null
    const run: AlignerRun = async (action, success) => {
      // The screens hide every change while viewing; this stops any that slips through, and the
      // database refuses changes to someone else's treatment anyway.
      if (viewed) {
        toast.error(VIEW_ONLY_COPY)
        return false
      }
      try {
        const result = await action(app)
        if (!result.ok) {
          toast.error(ERROR_COPY[result.error])
          return false
        }
        setData(await app.getOverview())
        if (success) toast(success)
        return true
      } catch (error) {
        console.error('aligner: change failed', error)
        toast.error(OFFLINE_COPY)
        return false
      }
    }
    // Reads and AI comparisons change nothing about the treatment, so they also run while
    // viewing someone else's, and the data needs no refresh afterwards.
    const ask: AlignerAsk = async (action) => {
      try {
        const result = await action(app)
        if (result.ok) return result.value
        toast.error(ERROR_COPY[result.error])
        return null
      } catch (error) {
        console.error('aligner: request failed', error)
        toast.error(OFFLINE_COPY)
        return null
      }
    }
    return {
      data: viewed ? viewed.overview : data,
      run,
      ask,
      isReadOnly: viewed !== null,
      hasOwnTreatment: data.treatment !== null,
      shared: shared && { wearerName: shared.wearerName },
      view,
      setView,
    }
  }, [app, data, shared, view])

  if (hasFailed && !data) {
    return <ErrorState message={OFFLINE_COPY} onRetry={retry} />
  }
  if (!store) return <LoadingState />
  return <AlignerStoreContext.Provider value={store}>{children}</AlignerStoreContext.Provider>
}
