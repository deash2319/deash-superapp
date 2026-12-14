import { createContext, useContext } from 'react'
import type { Result } from '@/lib/result'
import type { AlignerError } from '../../domain/aligner.constants'
import type { AlignerContainer, AlignerOverview } from '../../server/aligner.container'

/** Runs one use case, tells the wearer how it went and refreshes the data; true when it worked. */
export type AlignerRun = <T>(
  action: (app: AlignerContainer) => Promise<Result<T, AlignerError>>,
  success?: string,
) => Promise<boolean>

/**
 * Runs a use case that changes nothing about the treatment, such as an AI comparison, even
 * while viewing; gives its value, or null after telling the person what went wrong.
 */
export type AlignerAsk = <T>(
  action: (app: AlignerContainer) => Promise<Result<T, AlignerError>>,
) => Promise<T | null>

/**
 * Which part of the app shows when you have no treatment of your own: the choice between
 * starting your own and viewing someone else's, the setup form, or their progress.
 */
export type AlignerView = 'choose' | 'setup' | 'shared'

type AlignerStore = {
  /** What the screens show: your treatment, or the one you are viewing. */
  data: AlignerOverview
  run: AlignerRun
  ask: AlignerAsk
  /** True while viewing someone else's treatment; nothing on it can be changed. */
  isReadOnly: boolean
  /** Another household member's treatment you can view, when you have none of your own. */
  shared: { wearerName: string | null } | null
  view: AlignerView
  setView: (view: AlignerView) => void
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
