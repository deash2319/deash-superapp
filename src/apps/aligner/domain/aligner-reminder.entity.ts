/** The reminders, in minutes since the aligners came out. */
export const REMINDER_MINUTES = [30, 60] as const

export type ReminderLevel = (typeof REMINDER_MINUTES)[number]

/**
 * Breaks open longer than this get no reminder: by then the "back in" tap was almost always
 * forgotten, and a late buzz would only be noise.
 */
export const REMINDER_MAX_MINUTES = 180

/** An open break as the reminder sender sees it: when it started and what was already sent. */
export type ReminderBreak = {
  id: string
  wearerId: string
  startedAt: Date
  reminded30At: Date | null
  reminded60At: Date | null
}

/**
 * Which reminder a break is due now, or null. When both are due (the check missed the
 * 30-minute mark), only the 60-minute one goes, so the wearer gets one buzz, not two.
 */
export const dueReminder = (outBreak: ReminderBreak, now: Date): ReminderLevel | null => {
  // Whole minutes, rounded down, so a reminder never goes a few seconds early.
  const minutes = Math.floor((now.getTime() - outBreak.startedAt.getTime()) / 60_000)
  if (outBreak.reminded60At || minutes > REMINDER_MAX_MINUTES) return null
  if (minutes >= 60) return 60
  if (minutes >= 30 && !outBreak.reminded30At) return 30
  return null
}

const MESSAGES: Record<ReminderLevel, { title: string; body: string }> = {
  30: { title: 'Aligners out for 30 minutes', body: 'Time to put them back in.' },
  60: { title: 'Aligners out for an hour', body: 'Put them back in to stay on track today.' },
}

/** What the phone shows; tapping it opens Today. One tag, so a newer reminder replaces the last. */
export const reminderMessage = (level: ReminderLevel) => ({
  ...MESSAGES[level],
  url: '/aligner',
  tag: 'aligner-reminder',
})

export const TEST_REMINDER = {
  title: 'Reminders are on',
  body: 'This phone will buzz when your aligners have been out for 30 and 60 minutes.',
  url: '/aligner/settings',
  tag: 'aligner-test',
}
