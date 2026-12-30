import { useCallback } from 'react'
import { draftOf, type CalendarEvent, type EventDraft } from '../../domain/calendar-event.entity'
import { toast } from '@/lib/ui/toast'
import { useCalendarStore } from './use-calendar-store.hook'

/**
 * Saves a change to an event, says so, and offers to undo. Undo puts back only what an edit can
 * change, so a day taken out of the series in between stays out.
 */
export const useCalendarEdit = () => {
  const { dispatch } = useCalendarStore()
  return useCallback(
    (before: CalendarEvent, draft: EventDraft, message: string) => {
      dispatch({ type: 'saveEvent', id: before.id, draft })
      toast(message, {
        action: {
          label: 'Undo',
          onClick: () => dispatch({ type: 'saveEvent', id: before.id, draft: draftOf(before) }),
        },
      })
    },
    [dispatch],
  )
}
