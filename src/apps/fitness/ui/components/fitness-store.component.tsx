'use client'

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Result } from '@/lib/result'
import { ErrorState, LoadingState } from '@/lib/ui/states'
import { toast } from '@/lib/ui/toast'
import type { FitnessError } from '../../domain/fitness.constants'
import { applySetChanges } from '../../domain/fitness-set-queue.entity'
import {
  createMockFitnessContainer,
  type FitnessCoach,
  type FitnessContainer,
  type FitnessMockStart,
  type FitnessOverview,
  type RestAlertRequest,
} from '../../server/fitness.container'
import { readNow } from '../hooks/use-fitness-now.hook'
import { useSetQueue } from '../hooks/use-fitness-set-queue.hook'
import {
  FitnessStoreContext,
  type FitnessAsk,
  type FitnessRun,
} from '../hooks/use-fitness-store.hook'

const ERROR_COPY: Record<FitnessError, string> = {
  'not-found': 'That entry is gone. Try again.',
  'invalid-input': 'Something in that entry does not look right.',
  'already-exists': 'That is already in your list.',
  'no-open-workout': 'Start a workout first.',
  'workout-open': 'Finish the workout you have open first.',
  'no-body-weight': 'Add your body weight on Me first.',
  'no-routine': 'Set up a routine first.',
  'no-exercises': 'Add a few exercises first: start a workout and use Add exercise.',
  'coach-unavailable': 'The coach is not available right now. Try again later.',
  'coach-busy': 'The coach is busy. Try again in a minute.',
  'coach-failed': 'The coach could not answer that. Try again.',
  'signed-out': 'You are signed out. Sign in again to save this.',
}

const OFFLINE_COPY = 'Could not reach the database. Check your connection and try again.'

type FitnessStoreProps = {
  children: ReactNode
} & (
  | {
      /** The use cases to run: the live app, which saves to the database. */
      app: FitnessContainer
      /**
       * Your training as the layout read it on the server (ADR-0015). Given: the store opens on
       * it with no load from the browser. Null or left out: the browser loads it as before.
       */
      initial?: FitnessOverview | null
      start?: never
      coach?: never
    }
  | {
      app?: never
      initial?: never
      /** Tests: run on sample data, or on nothing, held in memory. */
      start: FitnessMockStart
      /** The AI coach for tests; without one every coach button says it is unavailable. */
      coach?: FitnessCoach
    }
)

type Ready = { state: 'ready'; data: FitnessOverview }
type Load = { state: 'loading' } | { state: 'failed' } | Ready

/** Holds the app's data for every screen and runs the use cases that change it. */
export const FitnessStore = ({
  app: liveApp,
  initial,
  start,
  coach,
  children,
}: FitnessStoreProps) => {
  const [app] = useState(
    () => liveApp ?? createMockFitnessContainer(start ?? 'sample', readNow(), coach),
  )
  // Only the first value counts: later renders of the layout don't replace what is on screen.
  const [served] = useState(initial ?? null)
  const [load, setLoad] = useState<Load>(() =>
    served ? { state: 'ready', data: served } : { state: 'loading' },
  )
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    // The server already read the first screen; a retry (attempt > 0) always reads again.
    if (served && attempt === 0) return
    let isCurrent = true
    app.getOverview().then(
      (data) => {
        if (isCurrent) setLoad({ state: 'ready', data })
      },
      () => {
        if (isCurrent) setLoad({ state: 'failed' })
      },
    )
    return () => {
      isCurrent = false
    }
  }, [app, attempt, served])

  const retry = useCallback(() => {
    setLoad({ state: 'loading' })
    setAttempt((count) => count + 1)
  }, [])

  // Once the waiting sets are saved, the data is read back quietly: the screen already shows them.
  const readBack = useCallback(() => {
    app.getOverview().then(
      (data) => setLoad({ state: 'ready', data }),
      () => {},
    )
  }, [app])
  const refused = useCallback((error: FitnessError) => {
    toast.error(`A set could not be saved. ${ERROR_COPY[error]}`)
  }, [])
  const queue = useSetQueue(app, { onSaved: readBack, onRefused: refused })

  const store = useMemo(() => {
    if (load.state !== 'ready') return null
    /** Reads the data again after a change; keeps what is on screen if that read fails. */
    const refresh = async () => {
      try {
        setLoad({ state: 'ready', data: await app.getOverview() })
      } catch {
        toast.error('Saved, but the screen could not refresh. Pull down or reopen the app.')
      }
    }
    /** Runs one action and says so when it was refused or never got through; null then. */
    const attemptAction = async <T,>(
      action: (app: FitnessContainer) => Promise<Result<T, FitnessError>>,
    ) => {
      try {
        const result = await action(app)
        if (result.ok) return result
        toast.error(ERROR_COPY[result.error])
      } catch (error) {
        // A dropped connection rejects; without this the button would just do nothing.
        console.error('fitness: action failed', error instanceof Error ? error.message : error)
        toast.error(OFFLINE_COPY)
      }
      return null
    }
    const ask: FitnessAsk = async (action) => {
      const result = await attemptAction(action)
      if (!result) return null
      await refresh()
      return result.value
    }
    const run: FitnessRun = async (action, success) => {
      const result = await attemptAction(action)
      if (!result) return false
      await refresh()
      const message = typeof success === 'function' ? success(result.value) : success
      if (message) toast(message)
      return true
    }
    const data = { ...load.data, liftSets: applySetChanges(load.data.liftSets, queue.queue) }
    const sets = {
      change: queue.push,
      waiting: queue.queue.length,
      trouble: queue.trouble,
      whenSaved: queue.whenSaved,
      dropWorkout: queue.dropWorkout,
    }
    // Fire and forget: an alert that fails to reach the server only means no push.
    const restAlerts = {
      schedule: (request: RestAlertRequest) => void app.scheduleRestAlert(request).catch(() => {}),
      cancel: () => void app.cancelRestAlert().catch(() => {}),
    }
    return { data, run, ask, sets, restAlerts }
  }, [app, load, queue.queue, queue.trouble, queue.push, queue.whenSaved, queue.dropWorkout])

  if (load.state === 'failed') {
    return (
      <ErrorState
        title="Could not load your training"
        message="Check that you are signed in and online, then try again."
        onRetry={retry}
      />
    )
  }
  if (!store) return <LoadingState />
  return <FitnessStoreContext.Provider value={store}>{children}</FitnessStoreContext.Provider>
}
