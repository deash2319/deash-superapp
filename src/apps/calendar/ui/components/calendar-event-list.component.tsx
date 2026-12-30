'use client'

import { useState } from 'react'
import type { CalendarEvent, EventOnDay } from '../../domain/calendar-event.entity'
import { useCalendarDelete } from '../hooks/use-calendar-delete.hook'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { CalendarDeleteRepeatSheet } from './calendar-delete-repeat-sheet.component'
import { CalendarEventRow } from './calendar-event-row.component'
import { CalendarEventSheet } from './calendar-event-sheet.component'

type CalendarEventListProps = {
  /** The day these events are listed under. */
  day: Date
  /** One day's events, each placed on that day (see `eventsOnDay`). */
  events: readonly CalendarEvent[]
  emptyText?: string
}

/** A day's events; tapping one opens it, ✕ deletes it (asking first if it repeats), with Undo. */
export const CalendarEventList = ({ day, events, emptyText }: CalendarEventListProps) => {
  const { data } = useCalendarStore()
  const deleteEvents = useCalendarDelete()
  const [opened, setOpened] = useState<EventOnDay | null>(null)
  const [asked, setAsked] = useState<EventOnDay | null>(null)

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
            onOpen={() => setOpened({ event, day })}
            onDelete={() =>
              event.recurrence ? setAsked({ event, day }) : deleteEvents([event.id])
            }
          />
        ))}
      </ul>
      <CalendarEventSheet opened={opened} onClose={() => setOpened(null)} />
      <CalendarDeleteRepeatSheet opened={asked} onClose={() => setAsked(null)} />
    </>
  )
}
