'use client'

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ErrorState, LoadingState } from '@/lib/ui/states'
import { toast } from '@/lib/ui/toast'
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
} from '../hooks/use-calendar-store.hook'

export const ERROR_COPY: Record<CalendarError, string> = {
  'invalid-input': 'Something in that event does not look right.',
  'not-found': 'That was changed or removed on another phone. Showing the latest.',
  'signed-out': 'You were signed out. Sign in again to see the calendar.',
  'no-household': 'Your account is not in a household yet.',
}

const COULD_NOT_SAVE = 'Could not save that. Showing the latest.'

type CalendarStoreProps = {
  /** Where the calendar is saved. Left out, the store runs on sample data in this browser. */
  live?: CalendarBackend
  children: ReactNode
}

/**
 * Holds the calendar for every view. A tap changes the screen at once and is then saved in the
 * background; if saving fails, the screen reloads the saved calendar so nothing is shown that
 * was not kept.
 */
export const CalendarStore = ({ live, children }: CalendarStoreProps) => {
  const now = useCalendarNow()
  const [backend, setBackend] = useState<CalendarBackend>(
    () => live ?? createMockCalendarContainer('sample', new Date()),
  )
  const [data, setData] = useState<CalendarData | null>(null)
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
    let isCurrent = true
    void backend.load().then(
      (result) => {
        if (!isCurrent) return
        if (result.ok) setData(result.value)
        else setLoadError(ERROR_COPY[result.error])
      },
      () => {
        if (isCurrent) setLoadError('The calendar could not be loaded. Check your connection.')
      },
    )
    return () => {
      isCurrent = false
    }
  }, [backend])

  const dispatch = useCallback(
    (raw: CalendarAction) => {
      const action = withEventId(raw)
      setData((current) => current && calendarReducer(current, action))
      void saveAction(backend, action).then(
        (result) => {
          if (result.ok) return
          toast.error(ERROR_COPY[result.error])
          void reload()
        },
        () => {
          toast.error(COULD_NOT_SAVE)
          void reload()
        },
      )
    },
    [backend, reload],
  )

  const store = useMemo(() => {
    if (!data) return null
    const restart = (start: CalendarMockStart) => {
      setData(null)
      setBackend(createMockCalendarContainer(start, new Date()))
    }
    return { data, dispatch, now, sample: live ? undefined : { restart } }
  }, [data, dispatch, now, live])

  if (loadError && !data) return <ErrorState message={loadError} onRetry={() => void reload()} />
  if (!store) return <LoadingState />
  return <CalendarStoreContext.Provider value={store}>{children}</CalendarStoreContext.Provider>
}
