import {
  addEventAction,
  deleteEventsAction,
  loadCalendarAction,
  markSeenAction,
  moveOccurrenceAction,
  moveSeriesAction,
  putBackOccurrenceAction,
  restoreEventsAction,
  saveBadgeAction,
  saveEventAction,
  saveViewSettingsAction,
  skipDayAction,
  unskipDayAction,
} from './calendar-data.actions'
import type { CalendarBackend } from './calendar.container'

/** The phone's own time zone, read at each call so a trip abroad is picked up straight away. */
export const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

/**
 * The screens' backend when Supabase is set up: each call goes to a server action, which saves
 * to the database. It has the same shape as the sample container, so the screens do not change.
 */
export const createLiveCalendarBackend = (timeZone = browserTimeZone): CalendarBackend => ({
  load: () => loadCalendarAction(timeZone()),
  addEvent: (input) => addEventAction(timeZone(), input),
  saveEvent: (input) => saveEventAction(timeZone(), input),
  deleteEvents: (ids) => deleteEventsAction(timeZone(), ids),
  restoreEvents: (ids) => restoreEventsAction(timeZone(), ids),
  skipDay: (input) => skipDayAction(timeZone(), input),
  unskipDay: (input) => unskipDayAction(timeZone(), input),
  moveOccurrence: (input) => moveOccurrenceAction(timeZone(), input),
  putBackOccurrence: (input) => putBackOccurrenceAction(timeZone(), input),
  moveSeries: (input) => moveSeriesAction(timeZone(), input),
  saveBadge: (input) => saveBadgeAction(timeZone(), input),
  markSeen: (ids) => markSeenAction(timeZone(), ids),
  saveViewSettings: (change) => saveViewSettingsAction(timeZone(), change),
})
