'use client'

import { dateKey } from '../../domain/calendar-day.entity'
import type { ListedEvent } from '../../domain/calendar-day-events.entity'
import { listedTimeLabel } from '../../domain/calendar-label.entity'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { CalendarEventRow } from './calendar-event-row.component'
import type { SheetActions } from '../hooks/use-calendar-panel.hook'

type CalendarEventListProps = SheetActions & {
  /** The day these events are listed under. */
  day: Date
  /** What that day lists (see `eventsOnDay`). */
  events: readonly ListedEvent[]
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
      {events.map((listed) => {
        // The day it starts, which for a night still running is not the day listed.
        const tapped = { event: listed.event, day: listed.day }
        return (
          <CalendarEventRow
            key={`${tapped.event.id} ${dateKey(tapped.day)}`}
            event={tapped.event}
            time={listedTimeLabel(listed, day)}
            badge={data.badges.find((badge) => badge.id === tapped.event.badgeId)}
            onOpen={() => onOpen(tapped)}
            onDelete={() => onDelete(tapped)}
          />
        )
      })}
    </ul>
  )
}
