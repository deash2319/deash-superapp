'use client'

import type { CalendarEvent } from '../../domain/calendar-event.entity'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { CalendarEventRow } from './calendar-event-row.component'
import type { SheetActions } from './calendar-sheets.component'

type CalendarEventListProps = SheetActions & {
  /** The day these events are listed under. */
  day: Date
  /** One day's events, each placed on that day (see `eventsOnDay`). */
  events: readonly CalendarEvent[]
  emptyText?: string
}

/** A day's events; a tap says which event and which day, for the screen's `CalendarSheets`. */
export const CalendarEventList = ({
  day,
  events,
  emptyText,
  onOpen,
  onDelete,
}: CalendarEventListProps) => {
  const { data } = useCalendarStore()

  if (events.length === 0 && emptyText) {
    return (
      <p className="rounded-(--radius) border border-dashed px-3 py-3 text-sm text-muted-foreground">
        {emptyText}
      </p>
    )
  }

  return (
    <ul className="flex flex-col gap-1.5">
      {events.map((event) => (
        <CalendarEventRow
          key={event.id}
          event={event}
          badge={data.badges.find((badge) => badge.id === event.badgeId)}
          onOpen={() => onOpen({ event, day })}
          onDelete={() => onDelete({ event, day })}
        />
      ))}
    </ul>
  )
}
