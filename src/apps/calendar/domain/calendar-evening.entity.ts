import { startOfDay } from './calendar-day.entity'
import { timedListingsOn } from './calendar-day-events.entity'
import { fallsOnDay, type CalendarEvent } from './calendar-event.entity'
import { OPEN_ENDED_MINUTES } from './calendar-week-layout.entity'
import { EVENING_FROM_HOUR } from './calendar.constants'

/**
 * True when nothing is planned from 7pm to midnight, for anyone: no event that touches it, and
 * none for the whole day or the afternoon. Something with no end counts for an hour, as elsewhere.
 */
export const isEveningFree = (day: Date, events: readonly CalendarEvent[]) => {
  const evening = startOfDay(day)
  evening.setHours(EVENING_FROM_HOUR)
  const isTaken =
    events.some(
      (event) => (event.isAllDay || event.dayPeriod === 'pm') && fallsOnDay(event, day),
    ) ||
    timedListingsOn(events, day).some(({ part: { startsAt, endsAt } }) => {
      const until = endsAt?.getTime() ?? startsAt.getTime() + OPEN_ENDED_MINUTES * 60_000
      return until > evening.getTime()
    })
  return !isTaken
}
