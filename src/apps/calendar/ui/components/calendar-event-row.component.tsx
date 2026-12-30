import { RepeatIcon, XIcon } from 'lucide-react'
import { Card } from '@/lib/ui/card'
import type { Badge } from '../../domain/calendar-badge.entity'
import { isKiv, type CalendarEvent } from '../../domain/calendar-event.entity'
import { recurrenceLabel } from '../../domain/calendar-label.entity'
import { cn } from '@/lib/utils'

type CalendarEventRowProps = {
  event: CalendarEvent
  /** Its time as the day lists it (see `listedTimeLabel`). */
  time: string
  badge: Badge | undefined
  onOpen: () => void
  onDelete: () => void
}

/** One event in a day's list: who it is for by colour, its time, its title. */
export const CalendarEventRow = ({
  event,
  time,
  badge,
  onOpen,
  onDelete,
}: CalendarEventRowProps) => {
  const isTimed = !event.isAllDay && !event.dayPeriod
  const spoken = [
    event.title,
    time,
    badge ? `for ${badge.name}` : null,
    event.recurrence ? recurrenceLabel(event) : null,
  ]
    .filter(Boolean)
    .join(', ')
  return (
    <Card as="li" className="flex items-stretch overflow-hidden rounded-(--radius) border">
      <button
        type="button"
        onClick={onOpen}
        aria-label={spoken}
        className="flex min-h-12 min-w-0 flex-1 items-center gap-3 py-2.5 pr-1 text-left outline-none focus-visible:bg-accent"
      >
        <span
          aria-hidden
          className="w-1.5 self-stretch rounded-full bg-muted-foreground"
          style={badge ? { background: badge.colour } : undefined}
        />
        <span
          className={cn(
            'w-18 shrink-0 text-muted-foreground',
            isTimed
              ? 'calendar-display text-xs leading-tight tabular-nums'
              : 'text-[0.625rem] font-medium tracking-wide uppercase',
          )}
        >
          {time}
        </span>
        <span
          className={cn(
            'min-w-0 flex-1 truncate',
            isKiv(event.title) && 'text-(--calendar-kiv) italic',
          )}
        >
          {event.title}
          {event.recurrence && (
            <RepeatIcon aria-hidden className="ml-1.5 inline size-3.5 text-muted-foreground" />
          )}
        </span>
      </button>
      <button
        type="button"
        onClick={onDelete}
        aria-label={`Delete ${event.title}`}
        className="flex w-11 shrink-0 items-center justify-center text-muted-foreground outline-none hover:text-foreground focus-visible:bg-accent"
      >
        <XIcon aria-hidden className="size-4" />
      </button>
    </Card>
  )
}
