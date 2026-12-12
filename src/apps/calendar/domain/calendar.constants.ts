/** How an event repeats. Stored once and expanded for whichever days are on screen. */
export const RECURRENCES = ['daily', 'weekly', 'monthly', 'yearly'] as const
export type Recurrence = (typeof RECURRENCES)[number]

/** Half of the day, for events with no exact time ("gym am"). */
export const DAY_PERIODS = ['am', 'pm'] as const
export type DayPeriod = (typeof DAY_PERIODS)[number]

/** The three ways the old app showed the calendar. */
export const CALENDAR_VIEWS = ['agenda', 'week', 'month'] as const
export type CalendarView = (typeof CALENDAR_VIEWS)[number]

/** The agenda always shows at least this many days, starting today. */
export const AGENDA_MIN_DAYS = 7

/** A timed event with no time typed starts at 9 am, as in the old app. */
export const DEFAULT_START_HOUR = 9

export const MAX_TITLE_LENGTH = 200
