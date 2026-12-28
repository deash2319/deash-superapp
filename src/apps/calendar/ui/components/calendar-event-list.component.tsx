'use client'

import { useState } from 'react'
import type { CalendarEvent } from '../../domain/calendar-event.entity'
import { useCalendarDelete } from '../hooks/use-calendar-delete.hook'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { CalendarEventRow } from './calendar-event-row.component'
import { CalendarEventSheet } from './calendar-event-sheet.component'

type CalendarEventListProps = {
  /** One day's events, each placed on that day (see `eventsOnDay`). */
  events: readonly CalendarEvent[]
  emptyText?: string
}

/** A day's events; tapping one opens it, ✕ deletes it with a chance to undo. */
export const CalendarEventList = ({ events, emptyText }: CalendarEventListProps) => {
  const { data } = useCalendarStore()
  const deleteEvents = useCalendarDelete()
  const [opened, setOpened] = useState<CalendarEvent | null>(null)

  if (events.length === 0 && emptyText) {
    return (
      <p className="rounded-(--radius) border border-dashed px-3 py-3 text-sm text-muted-foreground">
        {emptyText}
      </p>
    )
  }

  return (
    <>
      <ul className="flex flex-col gap-1.5">
        {events.map((event) => (
          <CalendarEventRow
            key={event.id}
            event={event}
            badge={data.badges.find((badge) => badge.id === event.badgeId)}
            onOpen={() => setOpened(event)}
            onDelete={() => deleteEvents([event.id])}
          />
        ))}
      </ul>
      <CalendarEventSheet occurrence={opened} onClose={() => setOpened(null)} />
    </>
  )
}
