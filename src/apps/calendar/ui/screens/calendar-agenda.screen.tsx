'use client'

import { agendaDays, eventsOnDay } from '../../domain/calendar-day-events.entity'
import { dayHeading, shortDate } from '../../domain/calendar-label.entity'
import { AGENDA_MIN_DAYS } from '../../domain/calendar.constants'
import { CalendarEventList } from '../components/calendar-event-list.component'
import { CalendarSheets } from '../components/calendar-sheets.component'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'

/** From today on, only the days that have something on. */
export const CalendarAgendaScreen = () => {
  const { data, now } = useCalendarStore()
  const sections = agendaDays(data.events, now, AGENDA_MIN_DAYS)
    .map((day) => ({ day, events: eventsOnDay(data.events, day) }))
    .filter((section) => section.events.length > 0)

  return (
    <CalendarSheets>
      {(sheets) =>
        sections.length === 0 ? (
          <p className="rounded-(--radius) border border-dashed px-3 py-3 text-sm text-muted-foreground">
            Nothing on the calendar yet. Type something below, like &ldquo;dinner fri 7pm&rdquo;.
          </p>
        ) : (
          <div className="flex flex-col gap-5">
            {sections.map(({ day, events }) => (
              <section key={day.toISOString()} aria-label={dayHeading(day, now)}>
                <h2 className="calendar-display mb-2 flex justify-between border-b pb-1.5 text-sm font-medium">
                  <span>{dayHeading(day, now)}</span>
                  <span className="font-normal text-muted-foreground">{shortDate(day)}</span>
                </h2>
                <CalendarEventList day={day} events={events} {...sheets} />
              </section>
            ))}
          </div>
        )
      }
    </CalendarSheets>
  )
}
