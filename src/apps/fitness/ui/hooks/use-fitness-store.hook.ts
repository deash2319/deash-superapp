import { createContext, useContext } from 'react'
import type { Result } from '@/lib/result'
import type { FitnessError } from '../../domain/fitness.constants'
import type {
  FitnessContainer,
  FitnessMockStart,
  FitnessOverview,
} from '../../server/fitness.container'

/** Runs one use case, tells the person how it went and refreshes the data; true when it worked. */
export type FitnessRun = <T>(
  action: (app: FitnessContainer) => Promise<Result<T, FitnessError>>,
  success?: string | ((value: T) => string),
) => Promise<boolean>

export type FitnessStore = {
  data: FitnessOverview
  run: FitnessRun
  /** Mock phase only: starts again from the sample data or from nothing. */
  restart: (start: FitnessMockStart) => void
}

export const FitnessStoreContext = createContext<FitnessStore | null>(null)

/** The data every screen shows, and the way to change it. */
export const useFitnessStore = () => {
  const store = useContext(FitnessStoreContext)
  if (!store) throw new Error('useFitnessStore needs <FitnessStore> around it')
  return store
}
