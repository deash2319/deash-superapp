import { RepeatIcon } from 'lucide-react'
import type { Badge } from '../../domain/calendar-badge.entity'
import { isKiv, type CalendarEvent } from '../../domain/calendar-event.entity'
import { cn } from '@/lib/utils'

/** A badge's colour let down with the surface behind it, so any badge can carry normal text. */
export const badgeTint = (badge: Pick<Badge, 'colour'> | undefined) =>
  `color-mix(in srgb, ${badge?.colour ?? 'var(--muted-foreground)'} var(--calendar-tint), transparent)`

type CalendarEventCardProps = {
  event: CalendarEvent
  time: string
  badge: Badge | undefined
  onOpen: (from: HTMLElement) => void
}

/** One event in a laptop's side column: a tinted card with its time over its title. */
export const CalendarEventCard = ({ event, time, badge, onOpen }: CalendarEventCardProps) => (
  <button
    type="button"
    onClick={(press) => onOpen(press.currentTarget)}
    aria-label={[event.title, time, badge && `for ${badge.name}`].filter(Boolean).join(', ')}
    className="flex min-h-12 w-full items-stretch gap-2.5 rounded-lg p-1.5 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    style={{ background: badgeTint(badge) }}
  >
    <span
      aria-hidden
      className="w-1 shrink-0 rounded-full bg-muted-foreground inset-ring inset-ring-foreground/30"
      style={badge && { background: badge.colour }}
    />
    <span className="flex min-w-0 flex-col py-0.5">
      <span className="calendar-display flex items-center gap-1.5 text-xs tabular-nums">
        {time}
        {event.recurrence && <RepeatIcon aria-hidden className="size-3" />}
      </span>
      <span
        className={cn(
          'text-sm font-medium break-words',
          isKiv(event.title) && 'text-(--calendar-kiv) italic',
        )}
      >
        {event.title}
      </span>
    </span>
  </button>
)
