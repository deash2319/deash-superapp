/** How an event repeats. Stored once and expanded for whichever days are on screen. */
export const RECURRENCES = ['daily', 'weekly', 'monthly', 'yearly'] as const
export type Recurrence = (typeof RECURRENCES)[number]

/** Half of the day, for events with no exact time ("gym am"). */
export const DAY_PERIODS = ['am', 'pm'] as const
export type DayPeriod = (typeof DAY_PERIODS)[number]

/** From 1024 px: the laptop views, or the phone's own in the middle of the window. */
export const LAPTOP_LAYOUTS = ['wide', 'phone'] as const
export type LaptopLayout = (typeof LAPTOP_LAYOUTS)[number]

/** The list always shows at least this many days, starting today. */
export const LIST_MIN_DAYS = 7

/** An open Calendar reads what the other person changed this often. */
export const REFRESH_EVERY_MS = 3 * 60_000

/** A timed event is listed on a later day only if it still runs after this hour (6 am) there. */
export const CARRIED_OVER_AFTER_HOUR = 6

/** A timed event with no time typed starts at 9 am, as in the old app. */
export const DEFAULT_START_HOUR = 9

export const MAX_TITLE_LENGTH = 200

/** Expected ways a change can fail; anything else throws. */
export const CALENDAR_ERRORS = [
  'invalid-input',
  'not-found',
  // The other person saved it after this screen showed it; nothing was written.
  'changed-meanwhile',
  'signed-out',
  'no-household',
] as const
export type CalendarError = (typeof CALENDAR_ERRORS)[number]

/** Colours for members' badges, in order; people can change them afterwards. */
export const MEMBER_BADGE_COLOURS = ['#1F8A70', '#5B5FEF', '#D9480F', '#0B7285'] as const

/** The badge every household gets for things they do together. */
export const SHARED_BADGE = { name: 'us', colour: '#C9A036' } as const

/** The phone summaries: today's plans in the morning, the next 7 days at night. */
export const SUMMARY_KINDS = ['today', 'week'] as const
export type SummaryKind = (typeof SUMMARY_KINDS)[number]

/** When each summary goes, in minutes after midnight on the person's own clock. */
export const SUMMARY_TIMES: Record<SummaryKind, number> = { today: 7 * 60 + 30, week: 21 * 60 }

/**
 * A summary is due for this long after its time. The schedule looks every half hour, so a person
 * it could not reach at first gets one more try.
 */
export const SUMMARY_DUE_MINUTES = 60

/** The clock for someone whose phone has not told us its time zone yet. */
export const DEFAULT_TIME_ZONE = 'Asia/Singapore'

/** The night summary covers this many days, starting tomorrow. */
export const WEEK_SUMMARY_DAYS = 7

/** A summary lists at most this many plans and says how many more there are. */
export const SUMMARY_MAX_LINES = 15

/** The longest text a phone notification takes; `pushMessageSchema` refuses anything longer. */
export const SUMMARY_MAX_LENGTH = 300

/** The laptop's list has room to reach further: at least this many days, starting today. */
export const WIDE_LIST_MIN_DAYS = 60

/** From this many pixels a laptop's views have a column on their right (in Wide). */
export const SIDE_COLUMN_MIN_WIDTH = 1240

/** A press that moves less than this is still a click. */
export const DRAG_STARTS_AFTER_PX = 5

/** The laptop's Week lists this many days after it, under Coming up. */
export const COMING_UP_DAYS = 30

/** A repeating plan is checked against this many days ahead. */
export const CLASH_DAYS_AHEAD = 60

/** An evening runs from this hour (7 pm) to midnight. */
export const EVENING_FROM_HOUR = 19
