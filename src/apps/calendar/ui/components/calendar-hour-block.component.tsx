import type { KeyboardEvent, PointerEvent } from 'react'
import type { Badge } from '../../domain/calendar-badge.entity'
import { addDays, dateKey } from '../../domain/calendar-day.entity'
import { isKiv } from '../../domain/calendar-event.entity'
import { listedTimeLabel } from '../../domain/calendar-label.entity'
import type { HourBlock } from '../../domain/calendar-week-layout.entity'
import type { SheetActions } from '../hooks/use-calendar-panel.hook'
import { MOVE_HELP_ID } from './calendar-move-status.component'
import { cn } from '@/lib/utils'

/** The height of an hour. */
export const HOUR_PX = 44

/** Where so many minutes after midnight are in a day's column. */
export const topOf = (minute: number) => (minute / 60) * HOUR_PX

/** From this height an event has room for its time under its title. */
const TWO_LINES_PX = 40

/** A badge's colour over a solid surface, so an event can lie on another without mixing with it. */
const blockColours = (badge: Pick<Badge, 'colour'> | undefined, isPast: boolean) => {
  const colour = badge?.colour ?? 'var(--muted-foreground)'
  return {
    background: `color-mix(in srgb, ${colour} ${isPast ? 'var(--calendar-past-tint)' : 'var(--calendar-tint)'}, var(--popover))`,
    borderColor: `color-mix(in srgb, ${colour} ${isPast ? '45%, var(--border)' : '70%, var(--foreground)'})`,
  }
}

type CalendarHourBlockProps = Pick<SheetActions, 'onOpen'> & {
  block: HourBlock
  day: Date
  badge: Badge | undefined
  isPast: boolean
  /** True for the one being moved. */
  isMoving?: boolean
  /** Takes hold of the event, or of its bottom edge. */
  onGrab: (event: PointerEvent<HTMLElement>, isEnd?: boolean) => void
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void
}

/** False for the part of a night before midnight: that one ends in the next column. */
const endsHere = ({ to, hasEnd, listed: { event } }: HourBlock, day: Date) =>
  !hasEnd || to < 24 * 60 || (event.endsAt !== null && event.endsAt <= addDays(day, 1))

/** One event in the hour grid, as tall as it is long. With no end time it fades out at the bottom. */
export const CalendarHourBlock = ({
  block,
  day,
  badge,
  isPast,
  isMoving = false,
  onOpen,
  onGrab,
  onKeyDown,
}: CalendarHourBlockProps) => {
  const { listed, from, to, lane, hasEnd } = block
  const { event } = listed
  const height = topOf(to - from) - 2
  const time = listedTimeLabel(listed, day)
  const lines = Math.max(1, Math.floor((height - 22) / 16))
  return (
    <button
      type="button"
      data-event={`${event.id} ${dateKey(listed.day)}`}
      aria-describedby={MOVE_HELP_ID}
      onPointerDown={(press) => onGrab(press)}
      onKeyDown={onKeyDown}
      onClick={(press) => onOpen({ event, day: listed.day }, press.currentTarget)}
      aria-label={[
        event.title,
        time,
        badge && `for ${badge.name}`,
        event.recurrence && `repeats ${event.recurrence}`,
      ]
        .filter(Boolean)
        .join(', ')}
      className={cn(
        'absolute right-0.5 flex cursor-grab overflow-hidden rounded-md border px-1.5 text-left text-xs outline-none hover:z-20 focus-visible:z-20 focus-visible:ring-3 focus-visible:ring-ring/50',
        height < TWO_LINES_PX ? 'items-center gap-1.5' : 'flex-col py-1',
        lane === 0 ? 'left-0.5 z-1' : 'left-[30%] z-2',
        !hasEnd && 'rounded-b-none border-b-0',
        isPast && 'text-muted-foreground',
        isMoving && 'z-20 shadow-lg inset-ring-2 inset-ring-foreground',
      )}
      style={{
        top: topOf(from) + 1,
        height,
        ...blockColours(badge, isPast),
        ...(!hasEnd && {
          maskImage: 'linear-gradient(to bottom, black calc(100% - 10px), transparent)',
        }),
      }}
    >
      <span
        className={cn(
          'min-w-0 leading-4 font-medium',
          height < TWO_LINES_PX ? 'truncate' : 'shrink-0 overflow-hidden break-words hyphens-auto',
          isKiv(event.title) && 'text-(--calendar-kiv) italic',
        )}
        style={
          height < TWO_LINES_PX
            ? undefined
            : { display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: lines }
        }
      >
        {event.title}
      </span>
      <span className="calendar-display shrink-0 text-[0.6875rem] leading-4 whitespace-nowrap tabular-nums">
        {time}
        {event.recurrence ? ' ↻' : ''}
      </span>
      {endsHere(block, day) && (
        <span
          aria-hidden
          data-end-handle
          onPointerDown={(press) => onGrab(press, true)}
          className="absolute inset-x-0 bottom-0 h-1.5 cursor-ns-resize"
        />
      )}
    </button>
  )
}
