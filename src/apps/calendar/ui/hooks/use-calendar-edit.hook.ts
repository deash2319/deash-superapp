import { useCallback } from 'react'
import { draftOf, type CalendarEvent, type EventDraft } from '../../domain/calendar-event.entity'
import { toast } from '@/lib/ui/toast'
import { useCalendarStore } from './use-calendar-store.hook'

/**
 * Changes an event, says so, and offers to undo. `edit` shows the change at once; `saveEdit` waits
 * for the answer, for a form that has to stay open until it is kept. Both send the event as it was
 * before, so neither they nor Undo write over what the other person did meanwhile. Undo puts back
 * only what an edit can change, so a day taken out of the series in between stays out.
 */
export const useCalendarEdit = () => {
  const { dispatch, save } = useCalendarStore()

  const sayChanged = useCallback(
    (before: CalendarEvent, draft: EventDraft, message: string) =>
      toast(message, {
        action: {
          label: 'Undo',
          onClick: () =>
            dispatch({ type: 'saveEvent', id: before.id, draft: draftOf(before), was: draft }),
        },
      }),
    [dispatch],
  )

  const edit = useCallback(
    (before: CalendarEvent, draft: EventDraft, message: string) => {
      dispatch({ type: 'saveEvent', id: before.id, draft, was: draftOf(before) })
      sayChanged(before, draft, message)
    },
    [dispatch, sayChanged],
  )

  const saveEdit = useCallback(
    async (before: CalendarEvent, draft: EventDraft, message: string) => {
      const was = draftOf(before)
      const result = await save({ type: 'saveEvent', id: before.id, draft, was })
      if (result.ok) sayChanged(before, draft, message)
      return result
    },
    [save, sayChanged],
  )

  return { edit, saveEdit }
}
