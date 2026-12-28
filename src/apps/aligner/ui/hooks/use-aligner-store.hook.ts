import { createContext, useContext, useEffect } from 'react'
import type { Result } from '@/lib/result'
import type { AlignerChange } from '../../server/aligner.container'
import type { AlignerError } from '../../domain/aligner.constants'
import type { AlignerContainer, AlignerOverview } from '../../server/aligner.container'

/**
 * Runs one use case and tells the wearer how it went; true when it worked. With a `change`, the
 * screen shows it straight away and keeps the server's answer, or goes back to the saved data
 * if the server refuses. Without one, the data is read again once it has saved.
 */
export type AlignerRun = <T>(
  action: (app: AlignerContainer) => Promise<Result<T, AlignerError>>,
  success?: string,
  change?: AlignerChange<T>,
) => Promise<boolean>

/**
 * Runs a use case that changes nothing about the treatment, such as an AI comparison, even
 * while viewing; gives its value, or null after telling the person what went wrong.
 */
export type AlignerAsk = <T>(
  action: (app: AlignerContainer) => Promise<Result<T, AlignerError>>,
) => Promise<T | null>

/**
 * Whose treatment shows (ADR-0013): your own, or someone else's in the household ('shared').
 * With no treatment of your own, 'choose' and 'setup' pick between the choice of starting your
 * own or viewing theirs, and the setup form.
 */
export type AlignerView = 'own' | 'choose' | 'setup' | 'shared'

type AlignerStore = {
  /** What the screens show: your treatment, or the one you are viewing. */
  data: AlignerOverview
  run: AlignerRun
  ask: AlignerAsk
  /** True while viewing someone else's treatment; nothing on it can be changed. */
  isReadOnly: boolean
  /** True when you have a treatment of your own, even while viewing someone else's. */
  hasOwnTreatment: boolean
  /** Another household member's treatment you can view, or null when nobody else has one. */
  shared: { wearerName: string | null } | null
  view: AlignerView
  setView: (view: AlignerView) => void
  /** Photo path → address, for the photos signed so far. */
  photoUrls: Record<string, string>
  /** Signs the photos not signed yet (or signed too long ago), in one request. */
  loadPhotoUrls: (paths: readonly string[]) => void
}

export const AlignerStoreContext = createContext<AlignerStore | null>(null)

/** The data every screen shows, and the way to change it. Only holds state for the screens. */
export const useAlignerStore = () => {
  const store = useContext(AlignerStoreContext)
  if (!store) throw new Error('useAlignerStore needs <AlignerStore> around it')
  return store
}

/** For screens that only show once a treatment exists; the shell shows setup otherwise. */
export const useAlignerTreatment = () => {
  const { data, ...store } = useAlignerStore()
  if (!data.treatment) throw new Error('No treatment yet; the shell shows setup instead')
  return { ...data, ...store, treatment: data.treatment }
}

/**
 * Addresses for the photos a screen shows. They are signed when the screen first shows them,
 * not when the app opens, and kept while they are still good.
 */
export const useAlignerPhotoUrls = (paths: readonly string[]) => {
  const { photoUrls, loadPhotoUrls } = useAlignerStore()
  const key = paths.join('\n')
  useEffect(() => {
    if (key) loadPhotoUrls(key.split('\n'))
  }, [key, loadPhotoUrls])
  return photoUrls
}
