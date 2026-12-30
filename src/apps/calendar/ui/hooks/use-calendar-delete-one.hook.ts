import { useCallback } from 'react'
import type { CalendarEvent } from '../../domain/calendar-event.entity'
import { shortDate } from '../../domain/calendar-label.entity'
import { toastWithUndo } from '@/lib/ui/undo-toast'
import { useCalendarStore } from './use-calendar-store.hook'

/** Takes one day out of a repeating event and offers to undo; the rest of the series stays. */
export const useCalendarDeleteOne = () => {
  const { dispatch } = useCalendarStore()
  return useCallback(
    (event: CalendarEvent, day: Date) => {
      dispatch({ type: 'skipDay', id: event.id, day })
      toastWithUndo(`Removed ${event.title} on ${shortDate(day)}`, () =>
        dispatch({ type: 'unskipDay', id: event.id, day }),
      )
    },
    [dispatch],
  )
}
