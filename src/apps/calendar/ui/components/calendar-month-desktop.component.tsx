import { MoonIcon } from 'lucide-react'
import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import type { Badge } from '../../domain/calendar-badge.entity'
import { dateKey, isSameDay, startOfDay } from '../../domain/calendar-day.entity'
import { eventsOnDay } from '../../domain/calendar-day-events.entity'
import { holidayOn } from '../../domain/calendar-holiday.entity'
import { isKiv } from '../../domain/calendar-event.entity'
import {
  dayHeading,
  listedTimeLabel,
  monthHeading,
  shortDate,
} from '../../domain/calendar-label.entity'
import { layOutWeek, monthWeeks } from '../../domain/calendar-month-layout.entity'
import { useCalendarFittingLines } from '../hooks/use-calendar-fitting-lines.hook'
import {
  useCalendarMonthDrag,
  type CalendarMonthDragState,
} from '../hooks/use-calendar-month-drag.hook'
import {
  MONTH_STEPS,
  useCalendarMoveKeys,
  type CalendarMoveKeysState,
} from '../hooks/use-calendar-move-keys.hook'
import type { Move } from '../hooks/use-calendar-move.hook'
import type { CalendarMonthState } from '../hooks/use-calendar-month.hook'
import { Button } from '@/lib/ui/button'
import { cn } from '@/lib/utils'
import { CalendarAddOnDay } from './calendar-add-on-day.component'
import { CalendarArrows } from './calendar-arrows.component'
import { CalendarBadgeDot, onBadge } from './calendar-badge-dot.component'
import { CalendarDayCard, CalendarDayPanel } from './calendar-day-card.component'
import { dayNotes } from './calendar-day-notes.component'
import { CalendarMoveRepeatSheet } from './calendar-move-repeat-sheet.component'
import { CalendarMoveStatus, MOVE_HELP_ID } from './calendar-move-status.component'
import { CalendarDesktopView } from './calendar-desktop-view.component'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const HEAD_PX = 34
const LINE_PX = 24

/** Grid lines are counted from 1, and the day's number sits on the first. */
const atLine = (line: number) => line + 2

const MOVING = 'z-10 bg-popover shadow-lg inset-ring-2 inset-ring-foreground'

type MonthWeekProps = {
  days: readonly Date[]
  lines: number
  month: CalendarMonthState
  badgeOf: (id: string) => Badge | undefined
  drag: CalendarMonthDragState
  keys: CalendarMoveKeysState
}

/** One week: a cell for each day, bars across them, and each day's events by name. */
const MonthWeek = ({ days, lines, month, badgeOf, drag, keys }: MonthWeekProps) => {
  const { data, now, panel, cursor, selected, select, moving } = month
  /** What an event answers to while it can be moved. */
  const movable = (listed: Move['listed']) => ({
    'data-event': `${listed.event.id} ${dateKey(listed.day)}`,
    'aria-describedby': MOVE_HELP_ID,
    onPointerDown: (press: PointerEvent<HTMLElement>) => drag.grab(press, listed),
    onKeyDown: (press: KeyboardEvent<HTMLElement>) => keys.startMove(press, listed),
  })
  const isMoving = (id: string) => moving.move?.listed.event.id === id
  const { bars, cells } = layOutWeek(data.events, days, lines)
  const today = startOfDay(now)

  return (
    <div
      className="grid min-h-0 grid-cols-7 border-b last:border-b-0"
      style={{ gridTemplateRows: `${HEAD_PX}px repeat(${lines}, ${LINE_PX}px) 1fr` }}
    >
      {cells.map(({ day, rows, more }, column) => {
        const isToday = isSameDay(day, now)
        const isQuiet = day < today || day.getMonth() !== cursor.month
        const count = eventsOnDay(data.events, day).length
        const isFree = month.isFree(day)
        const holiday = holidayOn(day)
        return (
          <div key={dateKey(day)} className="contents">
            <button
              type="button"
              data-day={dateKey(day)}
              aria-pressed={isSameDay(day, selected)}
              aria-label={[
                dayHeading(day, now),
                count ? `, ${count} on` : '',
                ...dayNotes(day, isFree),
              ].join('')}
              onClick={() => select(day)}
              className={cn(
                'row-span-full flex items-start border-l p-1.5 text-left outline-none hover:bg-accent/60 focus-visible:inset-ring-3 focus-visible:inset-ring-ring/50',
                column === 0 && 'border-l-0',
                isQuiet && 'text-muted-foreground',
                isSameDay(day, selected) && 'bg-primary/12 inset-ring-2 inset-ring-primary',
              )}
              style={{ gridColumn: column + 1 }}
            >
              <span
                className={cn(
                  'grid h-6 min-w-6 place-items-center rounded-full px-1 text-[0.8125rem] font-medium tabular-nums',
                  isToday && 'bg-primary font-bold text-primary-foreground',
                )}
              >
                {day.getDate() === 1 ? shortDate(day) : day.getDate()}
              </span>
              {holiday && (
                <span className="min-w-0 flex-1 truncate pl-1 text-[0.6875rem] leading-6 text-muted-foreground">
                  {holiday}
                </span>
              )}
              {isFree && (
                <MoonIcon
                  aria-hidden
                  data-free-evening
                  className="mt-1.5 ml-auto size-3 shrink-0 text-muted-foreground"
                />
              )}
            </button>
            {rows.map(({ listed, line }) => {
              const { event } = listed
              const badge = badgeOf(event.badgeId)
              return (
                <button
                  key={`${event.id} ${dateKey(listed.day)}`}
                  type="button"
                  {...movable(listed)}
                  onClick={(press) => panel.onOpen({ event, day: listed.day }, press.currentTarget)}
                  aria-label={[event.title, listedTimeLabel(listed, day), badge?.name]
                    .filter(Boolean)
                    .join(', ')}
                  className={cn(
                    'mx-1 mb-0.5 flex min-w-0 cursor-grab items-center gap-1.5 rounded px-1 text-left text-xs outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50',
                    isQuiet && 'text-muted-foreground',
                    isMoving(event.id) && MOVING,
                  )}
                  style={{ gridColumn: column + 1, gridRow: atLine(line) }}
                >
                  <CalendarBadgeDot badge={badge} className="size-2" />
                  <span
                    className={cn('truncate', isKiv(event.title) && 'text-(--calendar-kiv) italic')}
                  >
                    {event.title}
                  </span>
                </button>
              )
            })}
            {more > 0 && (
              <button
                type="button"
                onClick={() => select(day)}
                aria-label={`${more} more on ${dayHeading(day, now)}`}
                className="mx-1 mb-0.5 rounded px-1 text-left text-xs text-muted-foreground outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
                style={{ gridColumn: column + 1, gridRow: atLine(lines - 1) }}
              >
                {`+${more} more`}
              </button>
            )}
          </div>
        )
      })}
      {bars.map(({ event, from, to, line, startsBefore, endsAfter }) => {
        const badge = badgeOf(event.badgeId)
        return (
          <button
            key={event.id}
            type="button"
            {...movable({ event, day: startOfDay(event.startsAt) })}
            onClick={(press) =>
              panel.onOpen({ event, day: startOfDay(event.startsAt) }, press.currentTarget)
            }
            aria-label={[
              event.title,
              `${shortDate(event.startsAt)} to ${shortDate(event.endsAt ?? event.startsAt)}`,
              badge?.name,
            ]
              .filter(Boolean)
              .join(', ')}
            className={cn(
              'z-1 mb-0.5 cursor-grab truncate bg-muted-foreground px-2 text-left text-xs font-medium text-background inset-ring inset-ring-foreground/15 outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
              !startsBefore && 'ml-1 rounded-l-md',
              !endsAfter && 'mr-1 rounded-r-md',
              isKiv(event.title) && 'italic',
              isMoving(event.id) && MOVING,
            )}
            style={{
              gridColumn: `${from + 1} / ${to + 2}`,
              gridRow: atLine(line),
              ...(badge && onBadge(badge.colour)),
            }}
          >
            {event.title}
          </button>
        )
      })}
    </div>
  )
}

/** Month on a laptop: names in the cells, bars for what lasts, and the picked day on the right. */
export const CalendarMonthDesktop = ({ month }: { month: CalendarMonthState }) => {
  const { data, now, panel, cursor, selected, events, moving } = month
  const weeks = monthWeeks(cursor.year, cursor.month)
  const cells = useRef<HTMLDivElement>(null)
  const lines = useCalendarFittingLines({
    grid: cells,
    rows: weeks.length,
    headPx: HEAD_PX + 4,
    linePx: LINE_PX,
    min: 2,
  })
  const { propose, drop, cancel } = moving
  const drag = useCalendarMonthDrag({ cells, propose, drop, cancel })
  const keys = useCalendarMoveKeys({
    steps: MONTH_STEPS,
    onPropose: propose,
    onDrop: drop,
    onCancel: cancel,
  })
  const badgeOf = (id: string) => data.badges.find((badge) => badge.id === id)
  const dayCard = {
    day: selected,
    now,
    events,
    badges: data.badges,
    isFree: month.isFree(selected),
    onOpen: panel.onOpen,
    children: <CalendarAddOnDay day={selected} now={now} onAdd={panel.onAdd} />,
  }

  return (
    <CalendarDesktopView
      view="month"
      title={monthHeading(cursor.year, cursor.month)}
      arrows={
        <>
          <CalendarArrows unit="month" onMove={month.move} />
          <Button variant="ghost" className="h-10 text-sm" onClick={month.goToToday}>
            This month
          </Button>
        </>
      }
      side={<CalendarDayCard {...dayCard} />}
      over={
        month.isDayOpen && (
          <CalendarDayPanel
            {...dayCard}
            onClose={month.closeDay}
            isCovered={panel.editor.event !== null}
          />
        )
      }
      editor={panel.editor}
    >
      <CalendarMoveStatus moving={moving} />
      <CalendarMoveRepeatSheet moving={moving} />
      <div aria-hidden className="grid grid-cols-7 border-b text-xs text-muted-foreground">
        {WEEKDAYS.map((weekday) => (
          <span key={weekday} className="px-2.5 py-2">
            {weekday}
          </span>
        ))}
      </div>
      <div
        ref={cells}
        {...drag.holder}
        className={cn(
          'grid min-h-0 flex-1 overflow-y-auto',
          drag.isDragging && 'cursor-grabbing select-none [&_button]:cursor-grabbing',
        )}
        style={{ gridTemplateRows: `repeat(${weeks.length}, minmax(min-content, 1fr))` }}
      >
        {weeks.map((days) => (
          <MonthWeek
            key={dateKey(days[0] ?? now)}
            days={days}
            lines={lines}
            month={month}
            badgeOf={badgeOf}
            drag={drag}
            keys={keys}
          />
        ))}
      </div>
    </CalendarDesktopView>
  )
}
