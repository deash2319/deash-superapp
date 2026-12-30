import type { ReactNode } from 'react'
import type { Badge } from '../../domain/calendar-badge.entity'
import { dateKey } from '../../domain/calendar-day.entity'
import type { ListedEvent } from '../../domain/calendar-day-events.entity'
import { dayHeading, listedTimeLabel, shortDate } from '../../domain/calendar-label.entity'
import type { SheetActions } from '../hooks/use-calendar-panel.hook'
import { Card } from '@/lib/ui/card'
import { SidePanel } from '@/lib/ui/side-panel'
import { CalendarDayNotes } from './calendar-day-notes.component'
import { CalendarEventCard } from './calendar-event-card.component'
import { PANEL_PLACE, PANEL_TITLE } from './calendar-event-panel.component'

type CalendarDayCardProps = Pick<SheetActions, 'onOpen'> & {
  day: Date
  now: Date
  events: readonly ListedEvent[]
  badges: readonly Badge[]
  isFree: boolean
  /** Under the events. */
  children?: ReactNode
}

/** "Today" says which day, but not its date. */
const DayDate = ({ day, now, isFree }: Pick<CalendarDayCardProps, 'day' | 'now' | 'isFree'>) => (
  <>
    {['Today', 'Tomorrow'].includes(dayHeading(day, now)) && (
      <p className="type-caption">{shortDate(day)}</p>
    )}
    <CalendarDayNotes day={day} isFree={isFree} className="mt-0.5" />
  </>
)

const DayEvents = ({ day, events, badges, onOpen, children }: CalendarDayCardProps) => (
  <>
    {events.length === 0 ? (
      <p className="text-sm text-muted-foreground">Nothing yet</p>
    ) : (
      <ul className="flex flex-col gap-1.5">
        {events.map((listed) => (
          <li key={`${listed.event.id} ${dateKey(listed.day)}`}>
            <CalendarEventCard
              event={listed.event}
              time={listedTimeLabel(listed, day)}
              badge={badges.find((badge) => badge.id === listed.event.badgeId)}
              onOpen={(from) => onOpen({ event: listed.event, day: listed.day }, from)}
            />
          </li>
        ))}
      </ul>
    )}
    {children}
  </>
)

/** One day and what is on it, in the laptop's right column. */
export const CalendarDayCard = (props: CalendarDayCardProps) => {
  const heading = dayHeading(props.day, props.now)
  return (
    <Card
      isDense
      as="section"
      aria-label={heading}
      className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto rounded-(--calendar-corner) border p-4"
    >
      <div>
        <h3 className={PANEL_TITLE}>{heading}</h3>
        <DayDate {...props} />
      </div>
      <DayEvents {...props} />
    </Card>
  )
}

type CalendarDayPanelProps = CalendarDayCardProps & {
  onClose: () => void
  /** True while an event lies over it: Escape is then the event's. */
  isCovered: boolean
}

/** The same day over the view, where the window has no room for a right column. */
export const CalendarDayPanel = ({ onClose, isCovered, ...props }: CalendarDayPanelProps) => (
  <SidePanel
    title={dayHeading(props.day, props.now)}
    focusKey={dateKey(props.day)}
    onClose={onClose}
    closesOnEscape={!isCovered}
    askingAbout={null}
    onKeepEditing={onClose}
    onDiscard={onClose}
    titleClassName={PANEL_TITLE}
    className={PANEL_PLACE}
  >
    <DayDate {...props} />
    <DayEvents {...props} />
  </SidePanel>
)
