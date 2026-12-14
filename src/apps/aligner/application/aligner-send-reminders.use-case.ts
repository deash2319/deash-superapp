import {
  dueReminder,
  reminderMessage,
  REMINDER_MAX_MINUTES,
} from '../domain/aligner-reminder.entity'
import type { ReminderNotifier, ReminderRepository } from './aligner-reminder.repository'

type SendRemindersDeps = { reminders: ReminderRepository; notify: ReminderNotifier }

export type ReminderRun = { due: number; sent: number; phones: number }

/**
 * Sends every reminder that is due now to the wearer's phones. Each reminder is claimed in the
 * database before it is sent, so it goes at most once, even if two runs overlap; if the push
 * then fails, it is not retried, since a late buzz is worse than a missed one.
 */
export const sendReminders =
  ({ reminders, notify }: SendRemindersDeps) =>
  async (now: Date): Promise<ReminderRun> => {
    const since = new Date(now.getTime() - REMINDER_MAX_MINUTES * 60_000)
    const run: ReminderRun = { due: 0, sent: 0, phones: 0 }
    for (const outBreak of await reminders.listOpen(since)) {
      const level = dueReminder(outBreak, now)
      if (!level) continue
      run.due += 1
      if (!(await reminders.claim(outBreak.id, level, now))) continue
      const tally = await notify(outBreak.wearerId, reminderMessage(level))
      run.sent += 1
      run.phones += tally.sent
    }
    return run
  }
