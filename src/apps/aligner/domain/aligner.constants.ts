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
