import type { ReminderBreak, ReminderLevel } from '../domain/aligner-reminder.entity'

/** The open breaks a reminder may be due for, across every household (ADR-0010). */
export type ReminderRepository = {
  /** Open, live breaks started after `since` with no 60-minute reminder yet, and their wearer. */
  listOpen: (since: Date) => Promise<ReminderBreak[]>
  /**
   * Marks the reminder as sent, only if it was not already and the break is still open.
   * True when this call made the mark, so two runs at once never both send.
   */
  claim: (breakId: string, level: ReminderLevel, at: Date) => Promise<boolean>
}

/** Sends a message to the wearer's phones. The tally is how many phones it reached. */
export type ReminderNotifier = (
  wearerId: string,
  message: { title: string; body: string; url: string; tag: string },
) => Promise<{ sent: number; gone: number; failed: number }>
