import { useRef, useState } from 'react'
import { ownBadgeId } from '../../domain/calendar-badge.entity'
import { startOfDay } from '../../domain/calendar-day.entity'
import type { EventOnDay } from '../../domain/calendar-event.entity'
import { blankEvent } from '../../domain/calendar-new-event.entity'
import type { Slot } from '../../domain/calendar-week-layout.entity'
import { useCalendarDelete } from './use-calendar-delete.hook'
import { useCalendarEventEditor } from './use-calendar-event-editor.hook'
import { useCalendarStore } from './use-calendar-store.hook'

/** What a list on the screen calls when an event, or its ✕, is tapped. */
export type SheetActions = {
  /** `from` is what was pressed: a laptop's panel gives the focus back to it on closing. */
  onOpen: (tapped: EventOnDay, from?: HTMLElement) => void
  onDelete: (tapped: EventOnDay) => void
}

/**
 * The event a screen has open, its form, and the "which ones?" question over a delete. It belongs
 * to the screen, above its lists and above the choice of layout: a day leaves the list when its
 * last event does, and a window can be made narrow, and neither may take an open form with it.
 */
export const useCalendarPanel = () => {
  const { data } = useCalendarStore()
  const deleteEvents = useCalendarDelete()
  const [opened, setOpened] = useState<EventOnDay | null>(null)
  const [asked, setAsked] = useState<EventOnDay | null>(null)
  const openedFrom = useRef<HTMLElement | undefined>(undefined)

  const close = () => {
    setOpened(null)
    if (openedFrom.current?.isConnected) openedFrom.current.focus()
    openedFrom.current = undefined
  }

  const editor = useCalendarEventEditor({ opened, onClose: close, onReopen: setOpened })

  const actions: SheetActions = {
    onOpen: (tapped, from) => {
      openedFrom.current = from
      setOpened(tapped)
    },
    /** A one-off goes in one tap; a repeat asks first, because one tap could take the series. */
    onDelete: (tapped) =>
      tapped.event.recurrence ? setAsked(tapped) : deleteEvents([tapped.event.id]),
  }

  /** Opens the form for a new event of this person's, on a time picked in the grid or on a day. */
  const onAdd = (slot: Slot, from?: HTMLElement) => {
    openedFrom.current = from
    setOpened({
      event: blankEvent(slot, ownBadgeId(data.badges, data.userId)),
      day: startOfDay(slot.startsAt),
    })
  }

  return { ...actions, onAdd, editor, asked, stopAsking: () => setAsked(null) }
}

export type CalendarPanelState = ReturnType<typeof useCalendarPanel>
