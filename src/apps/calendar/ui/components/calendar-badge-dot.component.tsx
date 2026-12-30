import { inkOn, type Badge } from '../../domain/calendar-badge.entity'
import { cn } from '@/lib/utils'

const INK = {
  light: 'var(--calendar-on-badge)',
  dark: 'var(--calendar-dark-on-badge)',
} as const

/** A badge's colour as a fill, with text that can be read on it however pale it is. */
export const onBadge = (colour: string) => ({ background: colour, color: INK[inkOn(colour)] })

type CalendarBadgeDotProps = { badge: Pick<Badge, 'colour'> | undefined; className?: string }

/** A badge's colour beside its name or its event; the fine ring keeps a pale one visible. */
export const CalendarBadgeDot = ({ badge, className }: CalendarBadgeDotProps) => (
  <span
    aria-hidden
    className={cn(
      'size-2.5 shrink-0 rounded-full bg-muted-foreground inset-ring inset-ring-foreground/30',
      className,
    )}
    style={badge && { background: badge.colour }}
  />
)
