import { useCallback } from 'react'
import type { CalendarEvent } from '../../domain/calendar-event.entity'
import { toast } from '@/lib/ui/toast'
import { useCalendarStore } from './use-calendar-store.hook'

/** Deletes whole events (every repeat included) and offers to undo, since nothing is lost yet. */
export const useCalendarDelete = () => {
  const { data, dispatch } = useCalendarStore()
  return useCallback(
    (ids: readonly string[]) => {
      const removed: CalendarEvent[] = data.events.filter((item) => ids.includes(item.id))
      if (removed.length === 0) return
      dispatch({ type: 'deleteEvents', ids })
      const [first] = removed
      const message =
        removed.length === 1 && first
          ? `Deleted ${first.title}`
          : `Deleted ${removed.length} events`
      toast(message, {
        action: {
          label: 'Undo',
          onClick: () => dispatch({ type: 'restoreEvents', events: removed }),
        },
      })
    },
    [data.events, dispatch],
  )
}
