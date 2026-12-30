import type { Badge } from '../../domain/calendar-badge.entity'
import { addDays, dateKey } from '../../domain/calendar-day.entity'
import type { CalendarEvent } from '../../domain/calendar-event.entity'
import { dayHeading, shortDate } from '../../domain/calendar-label.entity'
import { listMonths, listRowTime } from '../../domain/calendar-list.entity'
import { COMING_UP_DAYS } from '../../domain/calendar.constants'
import type { SheetActions } from '../hooks/use-calendar-panel.hook'
import { Card } from '@/lib/ui/card'
import { CalendarEventCard } from './calendar-event-card.component'
import { PANEL_TITLE } from './calendar-event-panel.component'

type CalendarComingUpProps = Pick<SheetActions, 'onOpen'> & {
  events: readonly CalendarEvent[]
  badges: readonly Badge[]
  now: Date
  /** The first day after the week on the screen. */
  from: Date
}

/** What comes after the week, day by day, on its right. */
export const CalendarComingUp = ({ events, badges, now, from, onOpen }: CalendarComingUpProps) => {
  const days = listMonths(events, from, addDays(from, COMING_UP_DAYS - 1)).flatMap(
    (month) => month.days,
  )
  return (
    <Card
      isDense
      as="section"
      aria-label="Coming up"
      className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto rounded-(--calendar-corner) border p-4"
    >
      <h3 className={PANEL_TITLE}>Coming up</h3>
      {days.length === 0 && <p className="text-sm text-muted-foreground">Nothing yet</p>}
      {days.map(({ day, rows }) => {
        const heading = dayHeading(day, now)
        const isNamed = heading === 'Today' || heading === 'Tomorrow'
        return (
          <section key={dateKey(day)} aria-label={heading} className="flex flex-col gap-1.5">
            <h4 className="mb-0.5 flex justify-between border-b pb-1 text-sm font-medium">
              {isNamed ? heading : day.toLocaleDateString('en-US', { weekday: 'long' })}
              <span className="font-normal text-muted-foreground">{shortDate(day)}</span>
            </h4>
            {rows.map((listed) => (
              <CalendarEventCard
                key={`${listed.event.id} ${dateKey(listed.day)}`}
                event={listed.event}
                time={listRowTime(listed, day)}
                badge={badges.find((badge) => badge.id === listed.event.badgeId)}
                onOpen={(pressed) => onOpen({ event: listed.event, day: listed.day }, pressed)}
              />
            ))}
          </section>
        )
      })}
    </Card>
  )
}
