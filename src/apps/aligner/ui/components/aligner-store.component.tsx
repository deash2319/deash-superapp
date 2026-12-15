'use client'

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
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
  type AlignerStart,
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

const PHOTO_COPY = 'Could not load the photos. Check your connection and try again.'

/** Photo links last an hour; they are signed again a little before that. */
const PHOTO_LINK_FRESH_MS = 50 * 60 * 1000

/** A signed photo, or null when the store has no such file, and when it was signed. */
type PhotoLink = { url: string | null; at: number }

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

/**
 * Your data, and someone else's in the household to view, whether or not you have your own.
 * The layout reads the same on the server; this is the way in when it could not.
 */
const loadOverviews = async (app: AlignerContainer): Promise<AlignerStart> => {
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
   * The first screen's data, read on the server. With it the app opens ready and reads nothing
   * from the phone; without it (null or left out) it loads from the phone as before.
   */
  initial?: AlignerStart | null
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
export const AlignerStore = ({
  start,
  initial,
  view: initialView,
  children,
}: AlignerStoreProps) => {
  const [app] = useState(() => containerFor(start))
  /** The data as the server last saved it. */
  const [data, setData] = useState<AlignerOverview | null>(initial?.own ?? null)
  /** A change shown before the server has answered; dropped once it does. */
  const [preview, setPreview] = useState<AlignerOverview | null>(null)
  const [shared, setShared] = useState<AlignerSharedOverview | null>(initial?.shared ?? null)
  const [view, setViewState] = useState<AlignerView>(
    () => initialView ?? (initial?.own.treatment ? 'own' : readSavedView()),
  )
  const [hasFailed, setHasFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [startedReady] = useState(() => Boolean(initial))
  const [photoLinks, setPhotoLinks] = useState<Record<string, PhotoLink>>({})
  // Bookkeeping for signing photos, read only when asking, never to draw the screen.
  const [signed] = useState(() => ({
    links: new Map<string, PhotoLink>(),
    asking: new Set<string>(),
  }))

  useEffect(() => {
    // The server already read the first screen; only a retry loads from the phone.
    if (startedReady && attempt === 0) return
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
  }, [app, attempt, initialView, startedReady])

  const loadPhotoUrls = useCallback(
    (paths: readonly string[]) => {
      const now = Date.now()
      const isFresh = (path: string) => {
        const link = signed.links.get(path)
        return link !== undefined && now - link.at < PHOTO_LINK_FRESH_MS
      }
      const wanted = [...new Set(paths)].filter(
        (path) => !signed.asking.has(path) && !isFresh(path),
      )
      if (wanted.length === 0) return
      wanted.forEach((path) => signed.asking.add(path))
      app
        .getPhotoUrls(wanted)
        .then((urls) => {
          const links = wanted.map((path) => [path, { url: urls[path] ?? null, at: now }] as const)
          links.forEach(([path, link]) => signed.links.set(path, link))
          setPhotoLinks((current) => ({ ...current, ...Object.fromEntries(links) }))
        })
        .catch((error: unknown) => {
          console.error('aligner: signing photos failed', error)
          toast.error(PHOTO_COPY)
        })
        .finally(() => wanted.forEach((path) => signed.asking.delete(path)))
    },
    [app, signed],
  )

  const photoUrls = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(photoLinks).flatMap(([path, link]) =>
          link.url === null ? [] : [[path, link.url] as const],
        ),
      ),
    [photoLinks],
  )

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
    const run: AlignerRun = async (action, success, change) => {
      // The screens hide every change while viewing; this stops any that slips through, and the
      // database refuses changes to someone else's treatment anyway.
      if (viewed) {
        toast.error(VIEW_ONLY_COPY)
        return false
      }
      if (change) setPreview(change.preview(data))
      try {
        const result = await action(app)
        if (!result.ok) {
          toast.error(ERROR_COPY[result.error])
          return false
        }
        if (change) {
          const { value } = result
          setData((saved) => saved && change.apply(saved, value))
        } else {
          setData(await app.getOverview())
        }
        if (success) toast(success)
        return true
      } catch (error) {
        console.error('aligner: change failed', error)
        toast.error(OFFLINE_COPY)
        return false
      } finally {
        // Kept or refused, the saved data is what shows now.
        if (change) setPreview(null)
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
      data: viewed ? viewed.overview : (preview ?? data),
      run,
      ask,
      isReadOnly: viewed !== null,
      hasOwnTreatment: data.treatment !== null,
      shared: shared && { wearerName: shared.wearerName },
      view,
      setView,
      photoUrls,
      loadPhotoUrls,
    }
  }, [app, data, preview, shared, view, photoUrls, loadPhotoUrls])

  if (hasFailed && !data) {
    return <ErrorState message={OFFLINE_COPY} onRetry={retry} />
  }
  if (!store) return <LoadingState />
  return <AlignerStoreContext.Provider value={store}>{children}</AlignerStoreContext.Provider>
}
