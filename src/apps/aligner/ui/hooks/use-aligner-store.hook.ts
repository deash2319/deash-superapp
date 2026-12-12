import { createContext, useContext } from 'react'
import type { Result } from '@/lib/result'
import type { AlignerError } from '../../domain/aligner.constants'
import type {
  AlignerContainer,
  AlignerMockStart,
  AlignerOverview,
} from '../../server/aligner.container'

/** Runs one use case, tells the wearer how it went and refreshes the data; true when it worked. */
export type AlignerRun = <T>(
  action: (app: AlignerContainer) => Promise<Result<T, AlignerError>>,
  success?: string,
) => Promise<boolean>

type AlignerStore = {
  data: AlignerOverview
  run: AlignerRun
  /** Mock phase only: starts again from the sample data or from nothing. */
  restart: (start: AlignerMockStart) => void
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
