import { useCallback, useEffect, useRef, useState } from 'react'
import type { Result } from '@/lib/result'
import type { FitnessError } from '../../domain/fitness.constants'
import {
  changedSetId,
  queueSetChange,
  setChangesSchema,
  stepPast,
  type SetChange,
  type SetTrouble,
} from '../../domain/fitness-set-queue.entity'
import type { FitnessContainer } from '../../server/fitness.container'

/** Where waiting set changes are kept, so a closed tab or a dead phone loses nothing. */
export const SET_QUEUE_KEY = 'fitness-set-queue'

/** How long to wait before trying again after the database could not be reached. */
export const RETRY_MS = 5_000

/** How often the server may fail on one change before the others go ahead of it. */
export const MAX_TRIES = 3

/** The browser's error for a request that never got through; anything else came from the server. */
const isNoSignal = (error: unknown) => error instanceof TypeError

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
    const { id, workoutId, exerciseId, weightKg, reps, durationSeconds, effort, doneAt } =
      change.set
    return app.logSet({
      id,
      workoutId,
      exerciseId,
      weightKg,
      reps,
      doneAt,
      ...(durationSeconds ? { durationSeconds } : {}),
      ...(effort ? { effort } : {}),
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
  /** Called when a change can never be saved, such as to a workout already finished; it is dropped. */
  onRefused: (error: FitnessError) => void
}

/**
 * Set changes made at the gym, shown at once and sent to the database one by one in the
 * background. Nothing waits for the network: when it cannot be reached, the queue stays on the
 * phone and is sent again every few seconds, and as soon as the phone is back online. Signed out,
 * it waits for the next sign-in. A change the server keeps failing on lets the others go first and
 * stays, to be changed, deleted or tried again.
 */
export const useSetQueue = (app: FitnessContainer, { onSaved, onRefused }: SetQueueOptions) => {
  const [queue, setQueue] = useState<SetChange[]>(read)
  const [trouble, setTrouble] = useState<SetTrouble | null>(null)
  const [retry, setRetry] = useState(0)
  const sending = useRef<SetChange | null>(null)
  const waiters = useRef(new Set<(left: SetTrouble | null) => void>())
  const hasSent = useRef(false)
  /** How many times the server failed on each change, by the set it is about. */
  const failures = useRef(new Map<string, number>())
  const callbacks = useRef({ onSaved, onRefused })
  useEffect(() => {
    callbacks.current = { onSaved, onRefused }
  }, [onSaved, onRefused])

  useEffect(() => write(queue), [queue])

  useEffect(() => {
    const head = queue[0]
    if (!head) {
      waiters.current.forEach((resolve) => resolve(null))
      waiters.current.clear()
      if (hasSent.current) {
        hasSent.current = false
        callbacks.current.onSaved()
      }
      return
    }
    if (sending.current) return
    sending.current = head
    const isStuck = (change: SetChange) =>
      (failures.current.get(changedSetId(change)) ?? 0) >= MAX_TRIES
    /** Keeps everything on the phone for now, and says why. */
    const stop = (why: SetTrouble) => {
      setTrouble(why)
      // Those saved before this one have left the queue, so the screen needs them read back.
      if (hasSent.current) callbacks.current.onSaved()
      waiters.current.forEach((resolve) => resolve(why))
      waiters.current.clear()
    }
    send(app, head).then(
      (result) => {
        sending.current = null
        if (!result.ok && result.error === 'signed-out') return stop('signed-out')
        hasSent.current = true
        failures.current.delete(changedSetId(head))
        setTrouble(null)
        if (!isDone(head, result) && !result.ok) callbacks.current.onRefused(result.error)
        setQueue((current) => current.filter((change) => change !== head))
      },
      (error: unknown) => {
        sending.current = null
        if (isNoSignal(error)) return stop('offline')
        const id = changedSetId(head)
        failures.current.set(id, (failures.current.get(id) ?? 0) + 1)
        // The server may only be down for a moment, so the first failures wait like no signal does.
        if (!isStuck(head)) return stop('offline')
        if (queue.every(isStuck)) return stop('refused')
        setQueue(stepPast)
      },
    )
  }, [app, queue, retry])

  useEffect(() => {
    if (!trouble) return
    // With several refused, each try starts with the next one, so one cannot hold up the rest.
    const again = () =>
      trouble === 'refused' ? setQueue(stepPast) : setRetry((count) => count + 1)
    const whenShown = () => {
      if (document.visibilityState === 'visible') again()
    }
    // Only a lost signal comes back by itself; the rest is tried when the person returns.
    const timer = trouble === 'offline' ? setInterval(again, RETRY_MS) : undefined
    window.addEventListener('online', again)
    document.addEventListener('visibilitychange', whenShown)
    return () => {
      clearInterval(timer)
      window.removeEventListener('online', again)
      document.removeEventListener('visibilitychange', whenShown)
    }
  }, [trouble])

  /** Queues a change. The one being sent stays as it is, so nothing sent is changed under it. */
  const push = useCallback((change: SetChange) => {
    // Changed by the person: worth trying afresh.
    failures.current.delete(changedSetId(change))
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

  /** Resolves null once everything is saved, or why some of it is staying here for now. */
  const whenSaved = useCallback(
    () =>
      new Promise<SetTrouble | null>((resolve) => {
        if (queue.length === 0) return resolve(null)
        waiters.current.add(resolve)
        setRetry((count) => count + 1)
      }),
    [queue.length],
  )

  return { queue, trouble, push, dropWorkout, whenSaved }
}

export type SetQueue = ReturnType<typeof useSetQueue>
