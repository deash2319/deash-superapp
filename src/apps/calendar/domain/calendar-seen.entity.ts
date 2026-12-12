import type { CalendarEvent } from './calendar-event.entity'

/**
 * Events the other person added that this person has not acknowledged yet, for the
 * "new since you were last here" sheet. Was `event_acks` in the old app.
 */
export const newFromOthers = <E extends Pick<CalendarEvent, 'id' | 'createdBy'>>(
  events: readonly E[],
  userId: string,
  seenEventIds: ReadonlySet<string>,
) =>
  events.filter(
    (event) =>
      event.createdBy !== null && event.createdBy !== userId && !seenEventIds.has(event.id),
  )
