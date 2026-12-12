'use client'

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { LoadingState } from '@/lib/ui/states'
import { toast } from '@/lib/ui/toast'
import type { FitnessError } from '../../domain/fitness.constants'
import {
  createMockFitnessContainer,
  type FitnessCoach,
  type FitnessMockStart,
  type FitnessOverview,
} from '../../server/fitness.container'
import { readNow } from '../hooks/use-fitness-now.hook'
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
  'coach-unavailable':
    'The coach is not available here. It works in the live app once you are signed in.',
  'coach-busy': 'The coach is busy. Try again in a minute.',
  'coach-failed': 'The coach could not answer that. Try again.',
}

type FitnessStoreProps = {
  start: FitnessMockStart
  /** The AI coach; without one every coach button says it is unavailable. */
  coach?: FitnessCoach
  children: ReactNode
}

/** Holds the app's data for every screen and runs the use cases that change it. */
export const FitnessStore = ({ start, coach, children }: FitnessStoreProps) => {
  const [app, setApp] = useState(() => createMockFitnessContainer(start, readNow(), coach))
  const [data, setData] = useState<FitnessOverview | null>(null)

  useEffect(() => {
    let isCurrent = true
    void app.getOverview().then((overview) => {
      if (isCurrent) setData(overview)
    })
    return () => {
      isCurrent = false
    }
  }, [app])

  const store = useMemo(() => {
    if (!data) return null
    const ask: FitnessAsk = async (action) => {
      const result = await action(app)
      if (!result.ok) {
        toast.error(ERROR_COPY[result.error])
        return null
      }
      setData(await app.getOverview())
      return result.value
    }
    const run: FitnessRun = async (action, success) => {
      const result = await action(app)
      if (!result.ok) {
        toast.error(ERROR_COPY[result.error])
        return false
      }
      setData(await app.getOverview())
      const message = typeof success === 'function' ? success(result.value) : success
      if (message) toast(message)
      return true
    }
    const restart = (next: FitnessMockStart) =>
      setApp(createMockFitnessContainer(next, readNow(), coach))
    return { data, run, ask, restart }
  }, [app, data, coach])

  if (!store) return <LoadingState />
  return <FitnessStoreContext.Provider value={store}>{children}</FitnessStoreContext.Provider>
}
