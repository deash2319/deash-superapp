import { useState, type ReactNode } from 'react'
import type { Badge } from '../../domain/calendar-badge.entity'
import { dateKey, isSameDay, shiftMonth, startOfDay } from '../../domain/calendar-day.entity'
import { eventsOnDay } from '../../domain/calendar-day-events.entity'
import type { CalendarEvent } from '../../domain/calendar-event.entity'
import { holidayOn } from '../../domain/calendar-holiday.entity'
import { dayHeading, monthHeading } from '../../domain/calendar-label.entity'
import { monthWeeks } from '../../domain/calendar-month-layout.entity'
import { Card } from '@/lib/ui/card'
import { cn } from '@/lib/utils'
import { CalendarArrows } from './calendar-arrows.component'
import { CalendarBadgeDot } from './calendar-badge-dot.component'
import { dayNotes } from './calendar-day-notes.component'

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']

/** A day has room for this many dots, one for each badge with something on. */
const MAX_DOTS = 3

type CalendarMiniMonthProps = {
  events: readonly CalendarEvent[]
  badges: readonly Badge[]
  now: Date
  onPick: (day: Date) => void
  /** Under the grid. */
  children?: ReactNode
}

/** A small month beside the list: dots show the days with something on, and a day jumps to it. */
export const CalendarMiniMonth = ({
  events,
  badges,
  now,
  onPick,
  children,
}: CalendarMiniMonthProps) => {
  const [cursor, setCursor] = useState(() => ({ year: now.getFullYear(), month: now.getMonth() }))
  const today = startOfDay(now)
  const heading = monthHeading(cursor.year, cursor.month)

  return (
    <Card
      isDense
      as="section"
      aria-label="Jump to a day"
      className="flex flex-col gap-2 rounded-(--calendar-corner) border p-4"
    >
      <div className="-mt-1.5 -mr-2 flex items-center">
        <h3 className="calendar-display mr-auto text-base font-bold">{heading}</h3>
        <CalendarArrows
          unit="month"
          onMove={(by) => setCursor((current) => shiftMonth(current, by))}
        />
      </div>
      <div
        aria-hidden
        className="grid grid-cols-7 text-center text-[0.6875rem] text-muted-foreground"
      >
        {WEEKDAYS.map((weekday) => (
          <span key={weekday}>{weekday}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-0.5">
        {monthWeeks(cursor.year, cursor.month)
          .flat()
          .map((day) => {
            const listed = eventsOnDay(events, day)
            const ids = [...new Set(listed.map(({ event }) => event.badgeId))].slice(0, MAX_DOTS)
            const isToday = isSameDay(day, today)
            const isOther = day.getMonth() !== cursor.month
            return (
              <button
                key={dateKey(day)}
                type="button"
                // The list starts today, so there is nothing to jump to before it.
                disabled={day < today}
                onClick={() => onPick(day)}
                aria-label={[
                  dayHeading(day, now),
                  listed.length ? `, ${listed.length} on` : '',
                  ...dayNotes(day, false),
                ].join('')}
                className={cn(
                  'flex h-10 flex-col items-center justify-center gap-1 rounded-md text-[0.8125rem] outline-none enabled:hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50',
                  (isOther || day < today) && 'text-muted-foreground',
                  isToday &&
                    'bg-primary font-bold text-primary-foreground enabled:hover:bg-primary',
                )}
              >
                <span
                  className={cn(
                    holidayOn(day) &&
                      !isToday &&
                      day >= today &&
                      'font-semibold text-(--calendar-now)',
                  )}
                >
                  {day.getDate()}
                </span>
                <span className="flex h-1.5 gap-0.5">
                  {ids.map((id) => (
                    <CalendarBadgeDot
                      key={id}
                      badge={badges.find((badge) => badge.id === id)}
                      className="size-1.5"
                    />
                  ))}
                </span>
              </button>
            )
          })}
      </div>
      {children}
    </Card>
  )
}
