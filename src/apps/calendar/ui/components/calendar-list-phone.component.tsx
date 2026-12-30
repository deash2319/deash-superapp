import { dayHeading, shortDate } from '../../domain/calendar-label.entity'
import type { CalendarListState } from '../hooks/use-calendar-list.hook'
import { CalendarDayNotes } from './calendar-day-notes.component'
import { CalendarEventList } from './calendar-event-list.component'
import { CalendarSheets } from './calendar-sheets.component'

/** From today on, only the days that have something on. */
export const CalendarListPhone = ({ list }: { list: CalendarListState }) => {
  const { sections, now, panel } = list
  return (
    <>
      {sections.length === 0 ? (
        <p className="rounded-(--radius) border border-dashed px-3 py-3 text-sm text-muted-foreground">
          Nothing on the calendar yet. Type something below, like &ldquo;dinner fri 7pm&rdquo;.
        </p>
      ) : (
        <div className="flex flex-col gap-5">
          {sections.map(({ day, events }) => (
            <section key={day.toISOString()} aria-label={dayHeading(day, now)}>
              <div className="mb-2 border-b pb-1.5">
                <h2 className="calendar-display flex justify-between text-sm font-medium">
                  <span>{dayHeading(day, now)}</span>
                  <span className="font-normal text-muted-foreground">{shortDate(day)}</span>
                </h2>
                <CalendarDayNotes day={day} />
              </div>
              <CalendarEventList
                day={day}
                events={events}
                onOpen={panel.onOpen}
                onDelete={panel.onDelete}
              />
            </section>
          ))}
        </div>
      )}
      <CalendarSheets panel={panel} />
    </>
  )
}
