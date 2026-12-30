'use client'

import { useState } from 'react'
import { addDays, dateKey, startOfDay } from '../../domain/calendar-day.entity'
import { eventsOnDay } from '../../domain/calendar-day-events.entity'
import { isKiv, type EventOnDay } from '../../domain/calendar-event.entity'
import { listedTimeLabel } from '../../domain/calendar-label.entity'
import { CalendarEventSheet } from '../components/calendar-event-sheet.component'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { cn } from '@/lib/utils'

/** The next seven days, one row each, with every event as a coloured chip. */
export const CalendarWeekScreen = () => {
  const { data, now } = useCalendarStore()
  const [opened, setOpened] = useState<EventOnDay | null>(null)
  const days = Array.from({ length: 7 }, (_, index) => addDays(startOfDay(now), index))

  return (
    <>
      <ol className="flex flex-col">
        {days.map((day) => {
          const events = eventsOnDay(data.events, day)
          return (
            <li key={day.toISOString()} className="flex items-start gap-3 border-b py-2">
              <div className="calendar-display w-10 shrink-0">
                <div className="text-xs text-muted-foreground">
                  {day.toLocaleDateString('en-US', { weekday: 'short' })}
                </div>
                <div className="font-medium">{day.getDate()}</div>
              </div>
              {events.length === 0 ? (
                <span className="pt-1 text-xs text-muted-foreground">Nothing on</span>
              ) : (
                <div className="flex flex-1 flex-wrap gap-1.5">
                  {events.map((listed) => {
                    const { event, day: start } = listed
                    const badge = data.badges.find((item) => item.id === event.badgeId)
                    return (
                      <button
                        key={`${event.id} ${dateKey(start)}`}
                        type="button"
                        onClick={() => setOpened({ event, day: start })}
                        className={cn(
                          'inline-flex min-h-11 items-center rounded-full bg-muted-foreground px-3 py-1 text-xs text-(--calendar-on-badge)',
                          isKiv(event.title) && 'italic',
                        )}
                        style={badge ? { background: badge.colour } : undefined}
                      >
                        {listedTimeLabel(listed, day)} · {event.title}
                        {event.recurrence ? ' ↻' : ''}
                      </button>
                    )
                  })}
                </div>
              )}
            </li>
          )
        })}
      </ol>
      <CalendarEventSheet opened={opened} onClose={() => setOpened(null)} onReopen={setOpened} />
    </>
  )
}
