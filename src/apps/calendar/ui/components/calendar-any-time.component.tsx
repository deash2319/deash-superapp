import type { Badge } from '../../domain/calendar-badge.entity'
import { dateKey, startOfDay } from '../../domain/calendar-day.entity'
import { isKiv } from '../../domain/calendar-event.entity'
import { dayHeading, shortDate } from '../../domain/calendar-label.entity'
import { anyTimeOf } from '../../domain/calendar-week-layout.entity'
import type { CalendarWeekState } from '../hooks/use-calendar-week.hook'
import { cn } from '@/lib/utils'
import { badgeTint } from './calendar-event-card.component'
import { onBadge } from './calendar-badge-dot.component'

const LINE_PX = 28

const CHIP =
  'mx-0.5 mb-1 flex min-w-0 items-center rounded-md px-2 text-left text-xs font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

type CalendarAnyTimeProps = {
  week: CalendarWeekState
  badgeOf: (id: string) => Badge | undefined
}

/** The row above the hours: all-day, am, pm and several-day events, which have no place in them. */
export const CalendarAnyTime = ({ week, badgeOf }: CalendarAnyTimeProps) => {
  const { data, now, panel, openDay } = week
  const { bars, cells, lines } = anyTimeOf(data.events, week.week)
  const today = startOfDay(now)

  return (
    <div
      className="grid flex-1 grid-cols-7 pt-1"
      style={{ gridTemplateRows: `repeat(${lines}, ${LINE_PX}px)` }}
    >
      {cells.flatMap(({ day, rows, more }, column) => [
        <span
          key={dateKey(day)}
          aria-hidden
          className="row-span-full -mt-1 border-l"
          style={{ gridColumn: column + 1 }}
        />,
        ...rows.map(({ listed: { event }, line }) => {
          const badge = badgeOf(event.badgeId)
          return (
            <button
              key={`${event.id} ${dateKey(day)}`}
              type="button"
              data-event={`${event.id} ${dateKey(day)}`}
              onClick={(press) => panel.onOpen({ event, day }, press.currentTarget)}
              aria-label={[
                event.title,
                event.dayPeriod ?? 'all day',
                badge && `for ${badge.name}`,
                `on ${dayHeading(day, now)}`,
              ]
                .filter(Boolean)
                .join(', ')}
              className={cn(CHIP, 'gap-1.5', day < today && 'text-muted-foreground')}
              style={{
                gridColumn: column + 1,
                gridRow: line + 1,
                background: badgeTint(badge),
              }}
            >
              <span
                className={cn('truncate', isKiv(event.title) && 'text-(--calendar-kiv) italic')}
              >
                {event.title}
                {event.recurrence ? ' ↻' : ''}
              </span>
              {event.dayPeriod && (
                <span className="calendar-display ml-auto font-normal">{event.dayPeriod}</span>
              )}
            </button>
          )
        }),
        more > 0 && (
          <button
            key={`${dateKey(day)} more`}
            type="button"
            onClick={() => openDay(day)}
            aria-label={`${more} more at any time on ${dayHeading(day, now)}`}
            className={cn(CHIP, 'text-muted-foreground hover:bg-accent')}
            style={{ gridColumn: column + 1, gridRow: lines }}
          >
            {`+${more}`}
          </button>
        ),
      ])}
      {bars.map(({ event, from, to, line, startsBefore, endsAfter }) => {
        const badge = badgeOf(event.badgeId)
        return (
          <button
            key={event.id}
            type="button"
            data-event={`${event.id} ${dateKey(event.startsAt)}`}
            onClick={(press) =>
              panel.onOpen({ event, day: startOfDay(event.startsAt) }, press.currentTarget)
            }
            aria-label={[
              event.title,
              `${shortDate(event.startsAt)} to ${shortDate(event.endsAt ?? event.startsAt)}`,
              badge && `for ${badge.name}`,
            ]
              .filter(Boolean)
              .join(', ')}
            className={cn(
              CHIP,
              'z-1 bg-muted-foreground text-background inset-ring inset-ring-foreground/15',
              startsBefore && 'ml-0 rounded-l-none',
              endsAfter && 'mr-0 rounded-r-none',
              isKiv(event.title) && 'italic',
            )}
            style={{
              gridColumn: `${from + 1} / ${to + 2}`,
              gridRow: line + 1,
              ...(badge && onBadge(badge.colour)),
            }}
          >
            <span className="truncate">{event.title}</span>
          </button>
        )
      })}
    </div>
  )
}
