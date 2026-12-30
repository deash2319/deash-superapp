'use client'

import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { useState } from 'react'
import {
  dayFromAddress,
  isSameDay,
  monthMatrix,
  shiftMonth,
  startOfDay,
} from '../../domain/calendar-day.entity'
import { coversDay, eventsOnDay } from '../../domain/calendar-event.entity'
import { dayHeading, monthHeading } from '../../domain/calendar-label.entity'
import { CalendarEventList } from '../components/calendar-event-list.component'
import { CalendarSheets } from '../components/calendar-sheets.component'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { Button } from '@/lib/ui/button'
import { cn } from '@/lib/utils'

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']

type MonthProps = {
  /** The day asked for in the address (`?day=`), as the hub's Next 14 days opens one. */
  day?: string
}

/** A month grid starting on Monday; tap a day to see its events below. */
export const CalendarMonthScreen = ({ day }: MonthProps) => {
  const { data, now } = useCalendarStore()
  const [selected, setSelected] = useState(() => dayFromAddress(day) ?? startOfDay(now))
  const [cursor, setCursor] = useState(() => ({
    year: selected.getFullYear(),
    month: selected.getMonth(),
  }))
  const colourOf = (badgeId: string) => data.badges.find((badge) => badge.id === badgeId)?.colour

  return (
    <div>
      <div className="mb-2.5 flex items-center justify-between">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Previous month"
          onClick={() => setCursor((current) => shiftMonth(current, -1))}
        >
          <ChevronLeftIcon />
        </Button>
        <h2 className="calendar-display text-sm font-medium">
          {monthHeading(cursor.year, cursor.month)}
        </h2>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Next month"
          onClick={() => setCursor((current) => shiftMonth(current, 1))}
        >
          <ChevronRightIcon />
        </Button>
      </div>
      <div
        aria-hidden
        className="mb-1 grid grid-cols-7 text-center text-[0.625rem] text-muted-foreground"
      >
        {WEEKDAYS.map((weekday) => (
          <span key={weekday}>{weekday}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-0.5">
        {monthMatrix(cursor.year, cursor.month)
          .flat()
          .map((day) => {
            const onDay = data.events.filter((event) => coversDay(event, day))
            const allDay = onDay.filter((event) => event.isAllDay).slice(0, 2)
            const timedBadges = [
              ...new Set(onDay.filter((event) => !event.isAllDay).map((event) => event.badgeId)),
            ].slice(0, 3)
            const isSelected = isSameDay(day, selected)
            const isToday = isSameDay(day, now)
            return (
              <button
                key={day.toISOString()}
                type="button"
                aria-pressed={isSelected}
                aria-label={`${dayHeading(day, now)}${onDay.length ? `, ${onDay.length} on` : ''}`}
                onClick={() => setSelected(startOfDay(day))}
                className={cn(
                  'flex aspect-square flex-col items-center justify-center gap-0.5 rounded-[0.625rem] border text-xs',
                  day.getMonth() !== cursor.month && 'opacity-40',
                  isToday ? 'border-foreground' : 'border-transparent',
                  isSelected && 'bg-foreground text-background',
                )}
              >
                <span>{day.getDate()}</span>
                {allDay.length > 0 && (
                  <span className="flex w-3/4 flex-col gap-px">
                    {allDay.map((event) => (
                      <span
                        key={event.id}
                        className="h-0.5 rounded bg-current"
                        style={isSelected ? undefined : { background: colourOf(event.badgeId) }}
                      />
                    ))}
                  </span>
                )}
                {timedBadges.length > 0 && (
                  <span className="flex gap-0.5">
                    {timedBadges.map((badgeId) => (
                      <span
                        key={badgeId}
                        className="size-1 rounded-full bg-current"
                        style={isSelected ? undefined : { background: colourOf(badgeId) }}
                      />
                    ))}
                  </span>
                )}
              </button>
            )
          })}
      </div>
      <section className="mt-4" aria-label={dayHeading(selected, now)}>
        <h2 className="calendar-display mb-2 border-b pb-1.5 text-sm font-medium">
          {dayHeading(selected, now)}
        </h2>
        <CalendarSheets>
          {(sheets) => (
            <CalendarEventList
              day={selected}
              events={eventsOnDay(data.events, selected)}
              emptyText="Nothing yet"
              {...sheets}
            />
          )}
        </CalendarSheets>
      </section>
    </div>
  )
}
