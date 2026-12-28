/** The three photos of a weekly check-in, in the order they are shown. */
export const PHOTO_ANGLES = ['left', 'front', 'right'] as const

/** Starting values for a new treatment; all of them can be changed in Settings. */
export const TREATMENT_DEFAULTS = {
  totalTrays: 23,
  daysPerTray: 7,
  extraDays: 0,
  goalHours: 22,
} as const

export const NOTE_MAX_LENGTH = 200

/** Past this, saving a break asks first: it is probably a typo in the date. */
export const LONG_BREAK_MINUTES = 24 * 60

/** The two kinds of stretch a day splits into. */
export const WEAR_SEGMENT_KINDS = ['in', 'out'] as const

/** Expected failures a use case returns instead of throwing; the screens turn them into words. */
export const ALIGNER_ERRORS = [
  'no-treatment',
  'already-started',
  'not-found',
  'invalid-input',
  /** The two weeks share no angle with a photo, so there is nothing to compare. */
  'no-matching-photos',
  /** The AI is busy (rate limited); trying again in a minute usually works. */
  'ai-busy',
  /** The AI is not set up on this deployment, or did not answer. */
  'ai-unavailable',
  /** The AI would not read these photos. */
  'ai-blocked',
] as const

export type AlignerError = (typeof ALIGNER_ERRORS)[number]

/** A day up to this many hours short of the goal still counts as close. */
export const CLOSE_TO_GOAL_HOURS = 2

/** How a day shows on the calendar. Only `goal`, `close` and `short` say how the wear went. */
export const DAY_FACES = [
  'goal',
  'close',
  'short',
  /** No time out was logged, which is more likely a forgotten tap than 24 hours of wear. */
  'unlogged',
  /** The day treatment started, worn for part of the day only. */
  'partial',
  'today',
  /** Before treatment, or still to come. */
  'outside',
] as const

/** Tray colours in the order they repeat; neighbours are far apart on purpose. */
export const TRAY_COLOURS = ['lilac', 'mint', 'peach', 'sky', 'butter'] as const
