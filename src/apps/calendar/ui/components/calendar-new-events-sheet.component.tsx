'use client'

import { useState } from 'react'
import { dayHeading, timeLabel } from '../../domain/calendar-label.entity'
import { newFromOthers } from '../../domain/calendar-seen.entity'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'

/** On opening the app: what the other person added since this person last acknowledged. */
export const CalendarNewEventsSheet = () => {
  const { data, dispatch, now } = useCalendarStore()
  // Worked out once on opening, so events added while the app is open don't pop it up.
  const [fresh] = useState(() =>
    newFromOthers(data.events, data.userId, new Set(data.seenEventIds)),
  )
  const [isOpen, setIsOpen] = useState(fresh.length > 0)

  const acknowledge = () => {
    dispatch({ type: 'markSeen', ids: fresh.map((event) => event.id) })
    setIsOpen(false)
  }

  if (!isOpen) return null
  return (
    <Sheet
      open
      onOpenChange={(open) => !open && acknowledge()}
      title="New since you were last here"
      description={`${fresh.length} ${fresh.length === 1 ? 'thing was' : 'things were'} added while you were away.`}
    >
      <ul className="flex flex-col gap-1.5">
        {fresh.map((event) => (
          <li key={event.id} className="rounded-md border px-3 py-2 text-sm">
            <span className="font-medium">{event.title}</span>
            <span className="text-muted-foreground">
              {' '}
              · {dayHeading(event.startsAt, now)} {timeLabel(event)}
            </span>
          </li>
        ))}
      </ul>
      <Button size="block" onClick={acknowledge}>
        Acknowledge all
      </Button>
    </Sheet>
  )
}
