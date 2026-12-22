import { useCallback, useEffect, useRef, useState } from 'react'
import type { Result } from '@/lib/result'
import type { FitnessError } from '../../domain/fitness.constants'
import {
  queueSetChange,
  setChangesSchema,
  type SetChange,
} from '../../domain/fitness-set-queue.entity'
import type { FitnessContainer } from '../../server/fitness.container'

/** Where waiting set changes are kept, so a closed tab or a dead phone loses nothing. */
export const SET_QUEUE_KEY = 'fitness-set-queue'

/** How long to wait before trying again after the database could not be reached. */
export const RETRY_MS = 5_000

const read = (): SetChange[] => {
  try {
    const parsed = setChangesSchema.safeParse(
      JSON.parse(localStorage.getItem(SET_QUEUE_KEY) ?? '[]'),
    )
    return parsed.success ? parsed.data : []
  } catch {
    return []
  }
}

const write = (queue: readonly SetChange[]) => {
  try {
    if (queue.length === 0) localStorage.removeItem(SET_QUEUE_KEY)
    else localStorage.setItem(SET_QUEUE_KEY, JSON.stringify(queue))
  } catch {
    // Private browsing or full storage: the queue still works for this visit.
  }
}

const send = (app: FitnessContainer, change: SetChange): Promise<Result<unknown, FitnessError>> => {
  if (change.kind === 'log') {
    const { id, workoutId, exerciseId, weightKg, reps, durationSeconds, doneAt } = change.set
    return app.logSet({
      id,
      workoutId,
      exerciseId,
      weightKg,
      reps,
      doneAt,
      ...(durationSeconds ? { durationSeconds } : {}),
    })
  }
  if (change.kind === 'update') return app.updateSet(change)
  return app.deleteSet(change.id)
}

/** A change to a set that is already gone has nothing left to do. */
const isDone = (change: SetChange, result: Result<unknown, FitnessError>) =>
  result.ok || (change.kind !== 'log' && result.error === 'not-found')

type SetQueueOptions = {
  /** Called once the queue is empty again after sending, to read the saved data back. */
  onSaved: () => void
  /** Called when the database refused a change for good; the change is dropped. */
  onRefused: (error: FitnessError) => void
}

/**
 * Set changes made at the gym, shown at once and sent to the database one by one in the
 * background. Nothing waits for the network: when it cannot be reached, the queue stays on the
 * phone and is sent again every few seconds, and as soon as the phone is back online.
 */
export const useSetQueue = (app: FitnessContainer, { onSaved, onRefused }: SetQueueOptions) => {
  const [queue, setQueue] = useState<SetChange[]>(read)
  const [isOffline, setIsOffline] = useState(false)
  const [retry, setRetry] = useState(0)
  const sending = useRef<SetChange | null>(null)
  const waiters = useRef(new Set<(saved: boolean) => void>())
  const hasSent = useRef(false)
  const callbacks = useRef({ onSaved, onRefused })
  useEffect(() => {
    callbacks.current = { onSaved, onRefused }
  }, [onSaved, onRefused])

  useEffect(() => write(queue), [queue])

  useEffect(() => {
    const head = queue[0]
    if (!head) {
      waiters.current.forEach((resolve) => resolve(true))
      waiters.current.clear()
      if (hasSent.current) {
        hasSent.current = false
        callbacks.current.onSaved()
      }
      return
    }
    if (sending.current) return
    sending.current = head
    send(app, head).then(
      (result) => {
        sending.current = null
        hasSent.current = true
        setIsOffline(false)
        if (!isDone(head, result) && !result.ok) callbacks.current.onRefused(result.error)
        setQueue((current) => current.filter((change) => change !== head))
      },
      () => {
        sending.current = null
        setIsOffline(true)
        waiters.current.forEach((resolve) => resolve(false))
        waiters.current.clear()
      },
    )
  }, [app, queue, retry])

  useEffect(() => {
    if (!isOffline) return
    const again = () => setRetry((count) => count + 1)
    const timer = setInterval(again, RETRY_MS)
    window.addEventListener('online', again)
    return () => {
      clearInterval(timer)
      window.removeEventListener('online', again)
    }
  }, [isOffline])

  /** Queues a change. The one being sent stays as it is, so nothing sent is changed under it. */
  const push = useCallback((change: SetChange) => {
    setQueue((current) => {
      const head = current[0]
      if (head && head === sending.current)
        return [head, ...queueSetChange(current.slice(1), change)]
      return queueSetChange(current, change)
    })
  }, [])

  /** Forgets the waiting changes of a workout that was discarded. */
  const dropWorkout = useCallback((workoutId: string) => {
    setQueue((current) =>
      current.filter(
        (change) =>
          change === sending.current || change.kind !== 'log' || change.set.workoutId !== workoutId,
      ),
    )
  }, [])

  /** Resolves true once everything is saved, or false if the database cannot be reached now. */
  const whenSaved = useCallback(
    () =>
      new Promise<boolean>((resolve) => {
        if (queue.length === 0) return resolve(true)
        waiters.current.add(resolve)
        setRetry((count) => count + 1)
      }),
    [queue.length],
  )

  return { queue, isOffline, push, dropWorkout, whenSaved }
}

export type SetQueue = ReturnType<typeof useSetQueue>
