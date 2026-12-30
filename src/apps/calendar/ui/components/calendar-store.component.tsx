'use client'

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Result } from '@/lib/result'
import { ErrorState, LoadingState } from '@/lib/ui/states'
import { toast } from '@/lib/ui/toast'
import { useRefreshOnReturn } from '@/lib/ui/use-refresh-on-return.hook'
import type { CalendarError } from '../../domain/calendar.constants'
import {
  createMockCalendarContainer,
  type CalendarBackend,
  type CalendarData,
  type CalendarMockStart,
} from '../../server/calendar.container'
import { useCalendarNow } from '../hooks/use-calendar-now.hook'
import {
  calendarReducer,
  CalendarStoreContext,
  saveAction,
  withEventId,
  type CalendarAction,
  type SaveProblem,
} from '../hooks/use-calendar-store.hook'

export const ERROR_COPY: Record<CalendarError, string> = {
  'invalid-input': 'Something in that event does not look right.',
  'not-found': 'That was changed or removed on another phone. Showing the latest.',
  'changed-meanwhile': 'That was changed on another phone. Showing the latest.',
  'signed-out': 'You were signed out. Sign in again to see the calendar.',
  'no-household': 'Your account is not in a household yet.',
}

const COULD_NOT_SAVE = 'Could not save that. Showing the latest.'

type CalendarStoreProps = {
  /** Where the calendar is saved. Left out, the store runs on sample data in this browser. */
  live?: CalendarBackend
  /** The calendar as the server read it for the page (ADR-0015); null or left out loads it here. */
  initial?: CalendarData | null
  /** Told each time a change has been kept, for a page that shows the calendar elsewhere too. */
  onSaved?: () => void
  /** Read again this often while the page is shown; left out, only on coming back to it. */
  refreshEveryMs?: number
  children: ReactNode
}

/**
 * Holds the calendar for every view. A tap changes the screen at once and is then saved in the
 * background; if saving fails, the screen reloads the saved calendar so nothing is shown that
 * was not kept. An open calendar is read again on return, so it shows what the other person did.
 */
export const CalendarStore = ({
  live,
  initial,
  onSaved,
  refreshEveryMs,
  children,
}: CalendarStoreProps) => {
  const now = useCalendarNow()
  const [backend, setBackend] = useState<CalendarBackend>(
    () => live ?? createMockCalendarContainer('sample', new Date()),
  )
  const [data, setData] = useState<CalendarData | null>(initial ?? null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      const result = await backend.load()
      if (result.ok) {
        setData(result.value)
        setLoadError(null)
      } else setLoadError(ERROR_COPY[result.error])
    } catch {
      setLoadError('The calendar could not be loaded. Check your connection.')
    }
  }, [backend])

  useEffect(() => {
    // The page already brought the live calendar; a sample restart swaps the backend and loads.
    if (initial && backend === live) return
    let isCurrent = true
    void backend.load().then(
      (result) => {
        if (!isCurrent) return
        // Coming back to the app can have brought a newer calendar while this one was on its way.
        if (result.ok) setData((current) => current ?? result.value)
        else setLoadError(ERROR_COPY[result.error])
      },
      () => {
        if (isCurrent) setLoadError('The calendar could not be loaded. Check your connection.')
      },
    )
    return () => {
      isCurrent = false
    }
  }, [backend, initial, live])

  const read = useCallback(async () => {
    const result = await backend.load()
    return result.ok ? result.value : null
  }, [backend])
  const show = useCallback((latest: CalendarData) => {
    setData(latest)
    setLoadError(null)
  }, [])
  const { track, readAgain } = useRefreshOnReturn({ read, show, everyMs: refreshEveryMs })

  const dispatch = useCallback(
    (raw: CalendarAction) => {
      const action = withEventId(raw)
      setData((current) => current && calendarReducer(current, action))
      void track(() => saveAction(backend, action)).then(
        (result) => {
          if (result.ok) {
            onSaved?.()
            return
          }
          toast.error(ERROR_COPY[result.error])
          void readAgain()
        },
        () => {
          toast.error(COULD_NOT_SAVE)
          void readAgain()
        },
      )
    },
    [backend, track, readAgain, onSaved],
  )

  const save = useCallback(
    async (raw: CalendarAction): Promise<Result<void, SaveProblem>> => {
      const action = withEventId(raw)
      const notReached = { ok: false, error: 'not-reached' } as const
      const result = await track(() => saveAction(backend, action)).catch(() => notReached)
      if (result.ok) {
        setData((current) => current && calendarReducer(current, action))
        onSaved?.()
        return result
      }
      // The answer may have been lost on the way back. Trying again then finds the event there.
      if (result.error === 'not-reached' && action.type === 'addEvent') await readAgain()
      if (result.error !== 'changed-meanwhile' && result.error !== 'not-found') return result
      // The form compares with what is on the screen, so that has to be the latest first.
      return (await readAgain()) ? result : notReached
    },
    [backend, track, readAgain, onSaved],
  )

  const store = useMemo(() => {
    if (!data) return null
    const restart = (start: CalendarMockStart) => {
      setData(null)
      setBackend(createMockCalendarContainer(start, new Date()))
    }
    return { data, dispatch, save, now, sample: live ? undefined : { restart } }
  }, [data, dispatch, save, now, live])

  if (loadError && !data) return <ErrorState message={loadError} onRetry={() => void reload()} />
  if (!store) return <LoadingState />
  return <CalendarStoreContext.Provider value={store}>{children}</CalendarStoreContext.Provider>
}
