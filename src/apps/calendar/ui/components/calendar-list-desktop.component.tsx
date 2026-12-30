import { MapPinIcon, RepeatIcon } from 'lucide-react'
import { useEffect } from 'react'
import { dateKey, isSameDay } from '../../domain/calendar-day.entity'
import { isKiv } from '../../domain/calendar-event.entity'
import { dayHeading, recurrenceLabel } from '../../domain/calendar-label.entity'
import { listRowTime, type ListDay } from '../../domain/calendar-list.entity'
import type { CalendarListState } from '../hooks/use-calendar-list.hook'
import { cn } from '@/lib/utils'
import { CalendarBadgeDot } from './calendar-badge-dot.component'
import { CalendarDayNotes } from './calendar-day-notes.component'
import { CalendarDesktopView } from './calendar-desktop-view.component'
import { CalendarMiniMonth } from './calendar-mini-month.component'

const rowId = (day: Date) => `calendar-list-${dateKey(day)}`

const weekday = (day: Date) => day.toLocaleDateString('en-US', { weekday: 'long' })

type ListDayRowsProps = { listDay: ListDay; list: CalendarListState }

/** A day: its number and name on the left, a row for each event beside them. */
const ListDayRows = ({ listDay: { day, rows }, list }: ListDayRowsProps) => {
  const { data, now, panel } = list
  const heading = dayHeading(day, now)
  const isToday = isSameDay(day, now)
  const isNamed = isToday || heading === 'Tomorrow'
  return (
    <section
      id={rowId(day)}
      tabIndex={-1}
      aria-label={heading}
      className="flex scroll-mt-4 gap-4 border-b py-2.5 outline-none last:border-0 focus-visible:bg-accent"
    >
      <div className="flex w-34 shrink-0 items-start gap-3">
        <span
          className={cn(
            'calendar-display grid size-11 shrink-0 place-items-center rounded-(--radius) text-2xl font-bold tabular-nums',
            isToday && 'bg-primary text-primary-foreground',
          )}
        >
          {day.getDate()}
        </span>
        <div className="flex min-h-11 min-w-0 flex-col justify-center text-sm leading-tight font-medium">
          {isNamed && heading}
          <span className={cn(isNamed && 'text-xs font-normal text-muted-foreground')}>
            {weekday(day)}
          </span>
          <CalendarDayNotes day={day} />
        </div>
      </div>
      <ul className="min-w-0 flex-1">
        {rows.map((listed) => {
          const { event } = listed
          const badge = data.badges.find((item) => item.id === event.badgeId)
          const time = listRowTime(listed, day)
          return (
            <li key={`${event.id} ${dateKey(listed.day)}`}>
              <button
                type="button"
                onClick={(press) => panel.onOpen({ event, day: listed.day }, press.currentTarget)}
                aria-label={[
                  event.title,
                  time,
                  event.location && `at ${event.location}`,
                  badge && `for ${badge.name}`,
                  recurrenceLabel(event),
                ]
                  .filter(Boolean)
                  .join(', ')}
                className="grid min-h-11 w-full grid-cols-[7.75rem_auto_minmax(0,3fr)_minmax(0,2fr)_4.5rem] items-center gap-3 rounded-md px-2 py-1 text-left outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="calendar-display text-[0.8125rem] text-muted-foreground tabular-nums">
                  {time}
                </span>
                <CalendarBadgeDot badge={badge} />
                <span
                  className={cn(
                    'line-clamp-2 break-words text-[0.9375rem] font-medium',
                    isKiv(event.title) && 'text-(--calendar-kiv) italic',
                  )}
                >
                  {event.title}
                  {event.recurrence && (
                    <RepeatIcon
                      aria-hidden
                      className="ml-2 inline size-3.5 text-muted-foreground"
                    />
                  )}
                </span>
                <span className="flex min-w-0 items-center gap-1.5 text-[0.8125rem] text-muted-foreground">
                  {event.location && (
                    <>
                      <MapPinIcon aria-hidden className="size-3.5 shrink-0" />
                      <span className="truncate">{event.location}</span>
                    </>
                  )}
                </span>
                <span className="truncate text-right text-[0.8125rem] text-muted-foreground">
                  {badge?.name}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/**
 * List on a laptop: from today on, one row for each event across the width, with the months headed
 * and a small month on the right whose days jump the list.
 */
export const CalendarListDesktop = ({ list }: { list: CalendarListState }) => {
  const { months, target, jumpNote, data, now } = list

  const targetId = target && rowId(target.day)
  const targetCount = target?.count
  useEffect(() => {
    if (!targetId) return
    const row = document.getElementById(targetId)
    // Focus moves with it, so the keyboard and a screen reader go on from there.
    row?.focus({ preventScroll: true })
    row?.scrollIntoView({ block: 'start' })
  }, [targetId, targetCount])

  return (
    <CalendarDesktopView
      view="list"
      title="From today"
      editor={list.panel.editor}
      side={
        <CalendarMiniMonth events={data.events} badges={data.badges} now={now} onPick={list.jumpTo}>
          <p role="status" className="type-caption empty:hidden">
            {jumpNote}
          </p>
        </CalendarMiniMonth>
      }
    >
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
        {months.length === 0 ? (
          <p className="rounded-(--radius) border border-dashed px-4 py-4 text-sm text-muted-foreground">
            Nothing on the calendar yet. Type something above, like &ldquo;dinner fri 7pm&rdquo;.
          </p>
        ) : (
          <div className="flex flex-col gap-7">
            {months.map(({ heading, days }) => (
              <section key={heading} aria-label={heading}>
                <h3 className="calendar-display border-b pb-2 text-sm font-medium text-muted-foreground">
                  {heading}
                </h3>
                {days.map((listDay) => (
                  <ListDayRows key={dateKey(listDay.day)} listDay={listDay} list={list} />
                ))}
              </section>
            ))}
          </div>
        )}
      </div>
    </CalendarDesktopView>
  )
}
