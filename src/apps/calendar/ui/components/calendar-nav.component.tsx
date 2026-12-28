'use client'

import { CalendarDaysIcon, CalendarRangeIcon, ListIcon } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const VIEWS = [
  { href: '/calendar', label: 'Agenda', Icon: ListIcon },
  { href: '/calendar/week', label: 'Week', Icon: CalendarRangeIcon },
  { href: '/calendar/month', label: 'Month', Icon: CalendarDaysIcon },
] as const

/** The bottom bar between the calendar's views, shaped like every other app's. */
export const CalendarNav = () => {
  const pathname = usePathname()
  return (
    <nav aria-label="Calendar views" className="flex border-t">
      {VIEWS.map(({ href, label, Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? 'page' : undefined}
          className="flex h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground aria-[current=page]:font-bold aria-[current=page]:text-foreground"
        >
          <Icon aria-hidden className="size-5" />
          {label}
        </Link>
      ))}
    </nav>
  )
}
