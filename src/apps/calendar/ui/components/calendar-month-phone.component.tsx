import { ChevronLeftIcon, ChevronRightIcon, MoonIcon } from 'lucide-react'
import { isSameDay, monthMatrix } from '../../domain/calendar-day.entity'
import { eventsOnDay } from '../../domain/calendar-day-events.entity'
import { holidayOn } from '../../domain/calendar-holiday.entity'
import { dayHeading, monthHeading } from '../../domain/calendar-label.entity'
import type { CalendarMonthState } from '../hooks/use-calendar-month.hook'
import { Button } from '@/lib/ui/button'
import { cn } from '@/lib/utils'
import { CalendarAddOnDay } from './calendar-add-on-day.component'
import { CalendarDayNotes, dayNotes } from './calendar-day-notes.component'
import { CalendarEventList } from './calendar-event-list.component'
import { CalendarSheets } from './calendar-sheets.component'

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']

/** A month grid starting on Monday; tap a day to see its events below. */
export const CalendarMonthPhone = ({ month }: { month: CalendarMonthState }) => {
  const { data, now, panel, cursor, move, selected, select } = month
  const colourOf = (badgeId: string) => data.badges.find((badge) => badge.id === badgeId)?.colour

  return (
    <div>
      <div className="mb-2.5 flex items-center justify-between">
        <Button variant="ghost" size="icon" aria-label="Previous month" onClick={() => move(-1)}>
          <ChevronLeftIcon />
        </Button>
        <h2 className="calendar-display text-sm font-medium">
          {monthHeading(cursor.year, cursor.month)}
        </h2>
        <Button variant="ghost" size="icon" aria-label="Next month" onClick={() => move(1)}>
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
            const onDay = eventsOnDay(data.events, day).map(({ event }) => event)
            const allDay = onDay.filter((event) => event.isAllDay).slice(0, 2)
            const timedBadges = [
              ...new Set(onDay.filter((event) => !event.isAllDay).map((event) => event.badgeId)),
            ].slice(0, 3)
            const isSelected = isSameDay(day, selected)
            const isToday = isSameDay(day, now)
            const isFree = month.isFree(day)
            return (
              <button
                key={day.toISOString()}
                type="button"
                aria-pressed={isSelected}
                aria-label={[
                  dayHeading(day, now),
                  onDay.length ? `, ${onDay.length} on` : '',
                  ...dayNotes(day, isFree),
                ].join('')}
                onClick={() => select(day)}
                className={cn(
                  'relative flex aspect-square flex-col items-center justify-center gap-0.5 rounded-[0.625rem] border text-xs',
                  day.getMonth() !== cursor.month && 'opacity-40',
                  isToday ? 'border-foreground' : 'border-transparent',
                  isSelected && 'bg-foreground text-background',
                )}
              >
                <span
                  className={cn(
                    holidayOn(day) && !isSelected && 'font-semibold text-(--calendar-now)',
                  )}
                >
                  {day.getDate()}
                </span>
                {isFree && (
                  <MoonIcon
                    aria-hidden
                    data-free-evening
                    className={cn(
                      'absolute top-1 right-1 size-2.5',
                      !isSelected && 'text-muted-foreground',
                    )}
                  />
                )}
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
        <div className="mb-2 border-b pb-1.5">
          <h2 className="calendar-display text-sm font-medium">{dayHeading(selected, now)}</h2>
          <CalendarDayNotes day={selected} isFree={month.isFree(selected)} />
        </div>
        <CalendarEventList
          day={selected}
          events={month.events}
          emptyText="Nothing yet"
          onOpen={panel.onOpen}
          onDelete={panel.onDelete}
        />
        <div className="mt-3">
          <CalendarAddOnDay day={selected} now={now} onAdd={panel.onAdd} />
        </div>
        <CalendarSheets panel={panel} />
      </section>
    </div>
  )
}
