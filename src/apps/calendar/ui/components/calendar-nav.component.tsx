import { CalendarDaysIcon, CalendarRangeIcon, ListIcon } from 'lucide-react'
import { AppTabLinks } from '@/lib/ui/app-tab-bar'

const VIEWS = [
  { href: '/calendar', label: 'Agenda', Icon: ListIcon },
  { href: '/calendar/week', label: 'Week', Icon: CalendarRangeIcon },
  { href: '/calendar/month', label: 'Month', Icon: CalendarDaysIcon },
] as const

/** The links between the calendar's views, under the quick add in the bottom bar. */
export const CalendarNav = () => (
  <nav aria-label="Calendar views" className="flex border-t">
    <AppTabLinks tabs={VIEWS} />
  </nav>
)
