import { useLayoutEffect, useRef } from 'react'
import { addDays, dateKey, isSameDay, startOfDay } from '../../domain/calendar-day.entity'
import { eventsOnDay } from '../../domain/calendar-day-events.entity'
import { compactTime, dayHeading, rangeLabel, timeLabel } from '../../domain/calendar-label.entity'
import {
  atMinute,
  layOutHours,
  minuteOf,
  OPEN_ENDED_MINUTES,
  openingMinute,
  type Slot,
} from '../../domain/calendar-week-layout.entity'
import { HOUR_STEPS, useCalendarMoveKeys } from '../hooks/use-calendar-move-keys.hook'
import { useCalendarSlotPick } from '../hooks/use-calendar-slot-pick.hook'
import { useCalendarWeekDrag } from '../hooks/use-calendar-week-drag.hook'
import type { CalendarWeekState } from '../hooks/use-calendar-week.hook'
import { Button } from '@/lib/ui/button'
import { cn } from '@/lib/utils'
import { CalendarAddOnDay } from './calendar-add-on-day.component'
import { CalendarAnyTime } from './calendar-any-time.component'
import { CalendarArrows } from './calendar-arrows.component'
import { CalendarComingUp } from './calendar-coming-up.component'
import { CalendarDayNotes, dayNotes } from './calendar-day-notes.component'
import { CalendarDayPanel } from './calendar-day-card.component'
import { CalendarDesktopView } from './calendar-desktop-view.component'
import { CalendarMoveRepeatSheet } from './calendar-move-repeat-sheet.component'
import { CalendarMoveStatus } from './calendar-move-status.component'
import { CalendarHourBlock, HOUR_PX, topOf } from './calendar-hour-block.component'

const HOURS = Array.from({ length: 23 }, (_, index) => index + 1)

/** Room for "12pm" beside the columns, in every row. */
const GUTTER = 'w-14 shrink-0'

/** Both the head and the hours keep room for a scroll bar, so their columns stay in line. */
const SCROLL_ROOM = '[scrollbar-gutter:stable]'

const anHourAfter = (start: Date) => new Date(start.getTime() + OPEN_ENDED_MINUTES * 60_000)

/** Where a new event would go: while it is dragged out, and while its form is open. */
const SlotOutline = ({ startsAt, endsAt, title }: Slot & { title?: string }) => {
  const from = minuteOf(startsAt)
  const to = isSameDay(startsAt, endsAt) ? minuteOf(endsAt) : 24 * 60
  return (
    <div
      data-slot-outline
      className="pointer-events-none absolute inset-x-0.5 z-10 overflow-hidden rounded-md border-2 border-dashed border-foreground bg-popover px-1.5 text-xs leading-4 font-medium"
      style={{ top: topOf(from) + 1, height: Math.max(20, topOf(to - from) - 2) }}
    >
      {title && <span className="block truncate">{title}</span>}
      <span className="calendar-display block truncate text-[0.6875rem] font-normal">
        {timeLabel({ isAllDay: false, dayPeriod: null, startsAt, endsAt })}
      </span>
    </div>
  )
}

const DayHead = ({ day, week }: { day: Date; week: CalendarWeekState }) => {
  const { data, now } = week
  const isToday = isSameDay(day, now)
  const count = eventsOnDay(data.events, day).length
  const isFree = week.isFree(day)
  return (
    <button
      type="button"
      onClick={() => week.openDay(day)}
      aria-label={[
        dayHeading(day, now),
        count ? `, ${count} on` : '',
        ...dayNotes(day, isFree),
      ].join('')}
      className={cn(
        'flex min-w-0 flex-1 flex-col border-l px-2 pb-1 text-left text-sm outline-none hover:bg-accent focus-visible:inset-ring-3 focus-visible:inset-ring-ring/50',
        day < startOfDay(now) && 'text-muted-foreground',
        isToday && 'bg-primary/12',
      )}
    >
      <span className="flex h-11 items-center gap-1.5">
        {day.toLocaleDateString('en-US', { weekday: 'short' })}
        <span
          className={cn(
            'calendar-display text-lg font-bold tabular-nums',
            isToday &&
              'grid size-8 place-items-center rounded-full bg-primary text-primary-foreground',
          )}
        >
          {day.getDate()}
        </span>
        {day.getDate() === 1 && (
          <span className="truncate text-xs">
            {day.toLocaleDateString('en-US', { month: 'short' })}
          </span>
        )}
      </span>
      <CalendarDayNotes day={day} isFree={isFree} className="-mt-1 text-[0.6875rem]" />
    </button>
  )
}

/** Week on a laptop: seven columns of hours, and what comes after the week on the right. */
export const CalendarWeekDesktop = ({ week }: { week: CalendarWeekState }) => {
  const { data, now, panel, openedDay, draft, moving } = week
  const [monday = now] = week.week
  const after = addDays(monday, 7)
  const badgeOf = (id: string) => data.badges.find((badge) => badge.id === id)
  const { picking, handlers } = useCalendarSlotPick({ hourPx: HOUR_PX, onPick: panel.onAdd })

  const { propose, drop, cancel, move } = moving
  const hours = useRef<HTMLDivElement>(null)
  const anyTime = useRef<HTMLDivElement>(null)
  const drag = useCalendarWeekDrag({ hours, anyTime, hourPx: HOUR_PX, propose, drop, cancel })
  const keys = useCalendarMoveKeys({
    steps: HOUR_STEPS,
    onPropose: propose,
    onDrop: drop,
    onCancel: cancel,
  })
  const opensAt = openingMinute(data.events, week.week)
  const openedWeek = useRef('')
  useLayoutEffect(() => {
    // Once for each week: a plan added later must not move the grid under someone's hand.
    if (!hours.current || openedWeek.current === dateKey(monday)) return
    openedWeek.current = dateKey(monday)
    // A little above, so the first hour's own name shows.
    hours.current.scrollTop = Math.max(0, topOf(opensAt) - 10)
  }, [monday, opensAt])

  const dayPanel = openedDay && (
    <CalendarDayPanel
      day={openedDay}
      now={now}
      events={eventsOnDay(data.events, openedDay)}
      badges={data.badges}
      isFree={week.isFree(openedDay)}
      onOpen={panel.onOpen}
      onClose={week.closeDay}
      isCovered={panel.editor.event !== null}
    >
      <CalendarAddOnDay day={openedDay} now={now} onAdd={panel.onAdd} />
    </CalendarDayPanel>
  )

  return (
    <CalendarDesktopView
      view="week"
      title={rangeLabel(monday, addDays(monday, 6))}
      arrows={
        <>
          <CalendarArrows unit="week" onMove={week.move} />
          <Button variant="ghost" className="h-10 text-sm" onClick={week.goToToday}>
            This week
          </Button>
        </>
      }
      side={
        dayPanel || (
          <CalendarComingUp
            events={data.events}
            badges={data.badges}
            now={now}
            from={after}
            onOpen={panel.onOpen}
          />
        )
      }
      over={dayPanel}
      editor={panel.editor}
    >
      <CalendarMoveStatus moving={moving} />
      <CalendarMoveRepeatSheet moving={moving} />
      <div {...drag.holder} className={cn('shrink-0 overflow-hidden border-b', SCROLL_ROOM)}>
        <div className="flex border-b">
          <span className={GUTTER} />
          {week.week.map((day) => (
            <DayHead key={dateKey(day)} day={day} week={week} />
          ))}
        </div>
        <div className="flex">
          <span
            className={cn(
              GUTTER,
              'py-2 pr-2 text-right text-[0.6875rem] leading-3.5 text-muted-foreground',
            )}
          >
            any time
          </span>
          <CalendarAnyTime week={week} badgeOf={badgeOf} rowRef={anyTime} drag={drag} keys={keys} />
        </div>
      </div>
      <div
        ref={hours}
        {...drag.holder}
        className={cn(
          'min-h-0 flex-1 overflow-y-auto',
          SCROLL_ROOM,
          drag.isDragging && 'cursor-grabbing select-none [&_button]:cursor-grabbing',
        )}
        // The hours can be scrolled with the keyboard, even in a week with nothing to focus.
        tabIndex={0}
        role="group"
        aria-label={`Hours, ${rangeLabel(monday, addDays(monday, 6))}`}
      >
        <div className="flex" style={{ height: 24 * HOUR_PX }}>
          <div aria-hidden className={cn(GUTTER, 'relative')}>
            {HOURS.map((hour) => (
              <span
                key={hour}
                className="calendar-display absolute right-2 -translate-y-1/2 text-[0.6875rem] text-muted-foreground"
                style={{ top: topOf(hour * 60) }}
              >
                {compactTime(atMinute(monday, hour * 60))}
              </span>
            ))}
          </div>
          {week.week.map((day) => {
            const { blocks, more } = layOutHours(data.events, day)
            const isToday = isSameDay(day, now)
            const isPastDay = day < startOfDay(now)
            const outline = picking ?? (draft && !draft.isAllDay && !draft.dayPeriod ? draft : null)
            return (
              <div
                key={dateKey(day)}
                data-day={dateKey(day)}
                {...handlers(day)}
                className={cn(
                  'relative min-w-0 flex-1 cursor-pointer border-l select-none',
                  isToday && 'bg-primary/12',
                )}
                style={{
                  backgroundImage: `repeating-linear-gradient(to bottom, transparent 0 ${HOUR_PX - 1}px, var(--border) ${HOUR_PX - 1}px ${HOUR_PX}px)`,
                }}
              >
                {blocks.map((block) => (
                  <CalendarHourBlock
                    key={`${block.listed.event.id} ${dateKey(block.listed.day)}`}
                    block={block}
                    day={day}
                    badge={badgeOf(block.listed.event.badgeId)}
                    isPast={isPastDay || (isToday && block.to <= minuteOf(now))}
                    isMoving={move?.listed.event.id === block.listed.event.id}
                    onOpen={panel.onOpen}
                    onGrab={(press, isEnd) => drag.grab(press, block.listed, isEnd)}
                    onKeyDown={(press) => keys.startMove(press, block.listed)}
                  />
                ))}
                {more.map(({ from, count, foot }) => (
                  <button
                    key={from}
                    type="button"
                    onClick={() => week.openDay(day)}
                    aria-label={`${count} more at ${compactTime(atMinute(day, from))} on ${dayHeading(day, now)}`}
                    className="calendar-display absolute right-1.5 z-10 h-5.5 -translate-y-full rounded-full bg-foreground px-2 text-xs font-medium text-background outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    style={{ top: topOf(foot) - 5 }}
                  >
                    {`+${count}`}
                  </button>
                ))}
                {outline && isSameDay(outline.startsAt, day) && (
                  <SlotOutline
                    startsAt={outline.startsAt}
                    endsAt={outline.endsAt ?? anHourAfter(outline.startsAt)}
                    title={picking ? undefined : draft?.title}
                  />
                )}
                {isToday && (
                  <div
                    aria-hidden
                    data-now
                    className="pointer-events-none absolute inset-x-0 z-5 h-0.5 -translate-y-1/2 bg-(--calendar-now) before:absolute before:top-1/2 before:left-0 before:size-2.5 before:-translate-1/2 before:rounded-full before:bg-(--calendar-now)"
                    style={{ top: topOf(minuteOf(now)) }}
                  />
                )}
              </div>
            )
          })}
        </div>
      </div>
    </CalendarDesktopView>
  )
}
