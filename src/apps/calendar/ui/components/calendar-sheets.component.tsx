import { useState, type ReactNode } from 'react'
import type { EventOnDay } from '../../domain/calendar-event.entity'
import { useCalendarDelete } from '../hooks/use-calendar-delete.hook'
import { CalendarDeleteRepeatSheet } from './calendar-delete-repeat-sheet.component'
import { CalendarEventSheet } from './calendar-event-sheet.component'

/** What a list on the screen calls when an event, or its ✕, is tapped. */
export type SheetActions = {
  onOpen: (tapped: EventOnDay) => void
  onDelete: (tapped: EventOnDay) => void
}

type CalendarSheetsProps = { children: (actions: SheetActions) => ReactNode }

/**
 * Holds a screen's event sheet and its "which ones?" question. They sit around the lists, not in
 * them: a day leaves the agenda when its last event does, and must not take an open form with it.
 */
export const CalendarSheets = ({ children }: CalendarSheetsProps) => {
  const deleteEvents = useCalendarDelete()
  const [opened, setOpened] = useState<EventOnDay | null>(null)
  const [asked, setAsked] = useState<EventOnDay | null>(null)

  /** A one-off goes in one tap; a repeat asks first, because one tap could take the series. */
  const remove = (tapped: EventOnDay) =>
    tapped.event.recurrence ? setAsked(tapped) : deleteEvents([tapped.event.id])

  return (
    <>
      {children({ onOpen: setOpened, onDelete: remove })}
      <CalendarEventSheet opened={opened} onClose={() => setOpened(null)} onReopen={setOpened} />
      <CalendarDeleteRepeatSheet opened={asked} onClose={() => setAsked(null)} />
    </>
  )
}
