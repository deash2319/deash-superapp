import Link from 'next/link'
import { Card } from '@/lib/ui/card'
import { cn } from '@/lib/utils'

const VIEWS = [
  { view: 'list', href: '/calendar', label: 'List' },
  { view: 'week', href: '/calendar/week', label: 'Week' },
  { view: 'month', href: '/calendar/month', label: 'Month' },
] as const

export type CalendarView = (typeof VIEWS)[number]['view']

/** The laptop's switch between the views. They are links, so the browser's Back works. */
export const CalendarViewSwitch = ({
  current,
  className,
}: {
  current: CalendarView
  className?: string
}) => (
  <Card
    as="nav"
    aria-label="Calendar views"
    className={cn('flex shrink-0 gap-0.5 rounded-(--radius) border p-1', className)}
  >
    {VIEWS.map(({ view, href, label }) => (
      <Link
        key={view}
        href={href}
        aria-current={view === current ? 'page' : undefined}
        className="flex h-9 items-center rounded-[calc(var(--radius)-4px)] px-4 text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:bg-foreground aria-[current=page]:text-background"
      >
        {label}
      </Link>
    ))}
  </Card>
)
