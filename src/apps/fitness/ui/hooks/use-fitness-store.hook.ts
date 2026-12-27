import { createContext, useContext } from 'react'
import type { Result } from '@/lib/result'
import type { FitnessError } from '../../domain/fitness.constants'
import type { SetChange, SetTrouble } from '../../domain/fitness-set-queue.entity'
import type {
  FitnessContainer,
  FitnessOverview,
  RestAlertRequest,
} from '../../server/fitness.container'

/** Runs one use case, tells the person how it went and refreshes the data; true when it worked. */
export type FitnessRun = <T>(
  action: (app: FitnessContainer) => Promise<Result<T, FitnessError>>,
  success?: string | ((value: T) => string),
) => Promise<boolean>

/**
 * Runs one use case whose answer the screen shows, such as a coach reply. Refreshes the data and
 * tells the person if it failed; the answer, or null when it failed.
 */
export type FitnessAsk = <T>(
  action: (app: FitnessContainer) => Promise<Result<T, FitnessError>>,
) => Promise<T | null>

/** Set changes made at once on the phone and saved in the background (local first). */
export type FitnessSets = {
  /** Queues a logged, changed or deleted set; the screens show it straight away. */
  change: (change: SetChange) => void
  /** How many changes are still waiting to reach the database. */
  waiting: number
  /** Why changes are still on this phone, or null while they are being saved. */
  trouble: SetTrouble | null
  /** Resolves null once every change is saved, or why some are staying on this phone for now. */
  whenSaved: () => Promise<SetTrouble | null>
  /** Forgets waiting sets of a workout that was discarded. */
  dropWorkout: (workoutId: string) => void
}

/**
 * Rest timer alerts, asked for in the background: nothing waits on them, and a failure only
 * means no push (the phone still buzzes while the screen is on).
 */
export type FitnessRestAlerts = {
  schedule: (request: RestAlertRequest) => void
  cancel: () => void
}

export type FitnessStore = {
  /** The person's training, with waiting set changes already applied. */
  data: FitnessOverview
  run: FitnessRun
  ask: FitnessAsk
  sets: FitnessSets
  restAlerts: FitnessRestAlerts
}

export const FitnessStoreContext = createContext<FitnessStore | null>(null)

/** The data every screen shows, and the way to change it. */
export const useFitnessStore = () => {
  const store = useContext(FitnessStoreContext)
  if (!store) throw new Error('useFitnessStore needs <FitnessStore> around it')
  return store
}
