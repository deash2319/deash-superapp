import { dateKey } from '../../domain/calendar-day.entity'
import { eventsOnDay } from '../../domain/calendar-day-events.entity'
import { isKiv } from '../../domain/calendar-event.entity'
import { listedTimeLabel, rangeLabel } from '../../domain/calendar-label.entity'
import type { CalendarWeekState } from '../hooks/use-calendar-week.hook'
import { Button } from '@/lib/ui/button'
import { cn } from '@/lib/utils'
import { CalendarArrows } from './calendar-arrows.component'
import { onBadge } from './calendar-badge-dot.component'
import { CalendarDayNotes } from './calendar-day-notes.component'
import { CalendarSheets } from './calendar-sheets.component'

/** Seven days from today or from the arrows, one row each, with every event as a coloured chip. */
export const CalendarWeekPhone = ({ week }: { week: CalendarWeekState }) => {
  const { data, now, panel, days } = week
  const [first = now] = days
  return (
    <>
      <div className="mb-1 flex items-center gap-1">
        <h2 className="calendar-display mr-auto text-sm font-medium">
          {rangeLabel(first, days.at(-1) ?? first)}
        </h2>
        {!week.isFromToday && (
          <Button variant="ghost" className="h-11 text-sm" onClick={week.goToToday}>
            Today
          </Button>
        )}
        <CalendarArrows unit="week" onMove={week.move} className="size-11" />
      </div>
      <ol className="flex flex-col">
        {days.map((day) => {
          const events = eventsOnDay(data.events, day)
          return (
            <li key={dateKey(day)} className="flex items-start gap-3 border-b py-2">
              <div className="calendar-display w-10 shrink-0">
                <div className="text-xs text-muted-foreground">
                  {day.toLocaleDateString('en-US', { weekday: 'short' })}
                </div>
                <div className="font-medium">{day.getDate()}</div>
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <CalendarDayNotes
                  day={day}
                  isFree={week.isFree(day)}
                  className="flex flex-wrap gap-x-3 pt-0.5"
                />
                {events.length === 0 ? (
                  <span className="pt-0.5 text-xs text-muted-foreground">Nothing on</span>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {events.map((listed) => {
                      const { event, day: start } = listed
                      const badge = data.badges.find((item) => item.id === event.badgeId)
                      return (
                        <button
                          key={`${event.id} ${dateKey(start)}`}
                          type="button"
                          onClick={() => panel.onOpen({ event, day: start })}
                          className={cn(
                            'inline-flex min-h-11 items-center rounded-full bg-muted-foreground px-3 py-1 text-xs text-(--calendar-on-badge)',
                            isKiv(event.title) && 'italic',
                          )}
                          style={badge && onBadge(badge.colour)}
                        >
                          {listedTimeLabel(listed, day)} · {event.title}
                          {event.recurrence ? ' ↻' : ''}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            </li>
          )
        })}
      </ol>
      <CalendarSheets panel={panel} />
    </>
  )
}
