import {
  isReminderTime,
  localClock,
  reminderMessage,
  remindersDue,
} from '../domain/money-card-reminder.entity'
import type {
  CardReminderRepository,
  ReminderNotifier,
  ReminderSend,
} from './money-card-reminder.repository'

type SendCardRemindersDeps = {
  reminders: CardReminderRepository
  notify: ReminderNotifier
  /** The clock for people whose phone has not saved a time zone yet. */
  defaultTimeZone: string
  /** Told about each failure, which the run carries on past. */
  onError?: (error: unknown) => void
}

/** What one run did: people it was time for, people sent to, phones reached, failures. */
export type CardReminderRun = { people: number; sent: number; phones: number; failed: number }

/**
 * Sends card reminders to both people in each household, at 9 AM where each of them is, for
 * checks due that day and, 3 days later, for any still not done. A check either of them ticked
 * off is never sent. Each send is recorded before it goes, so a person gets each reminder once
 * even if two runs overlap; a send that fails is taken back so a later run can try again.
 */
export const sendCardReminders =
  ({ reminders, notify, defaultTimeZone, onError }: SendCardRemindersDeps) =>
  async (now: Date): Promise<CardReminderRun> => {
    const run: CardReminderRun = { people: 0, sent: 0, phones: 0, failed: 0 }
    const timeZones = await reminders.listTimeZones()
    const timeZoneOf = (userId: string) => timeZones.get(userId) ?? defaultTimeZone
    // At night on every clock nothing can be sent, so the households are not even read.
    const zones = new Set([defaultTimeZone, ...timeZones.values()])
    if (![...zones].some((zone) => isReminderTime(localClock(now, zone).minutes))) return run

    for (const household of await reminders.listHouseholds()) {
      const nameOf = (userId: string) => household.names.get(userId) || 'Your partner'
      for (const userId of household.memberIds) {
        const { day, minutes } = localClock(now, timeZoneOf(userId))
        if (!isReminderTime(minutes)) continue
        const due = remindersDue(household.cards, household.checks, day)
        if (due.length === 0) continue
        run.people += 1
        const claimed: typeof due = []
        const sends: ReminderSend[] = []
        try {
          for (const reminder of due) {
            const send: ReminderSend = {
              householdId: household.id,
              userId,
              cardId: reminder.cardId,
              kind: reminder.kind,
              period: reminder.period,
              round: reminder.round,
              forDate: day,
            }
            if (await reminders.claim(send)) {
              claimed.push(reminder)
              sends.push(send)
            }
          }
          const message = reminderMessage(claimed, household.cards, userId, nameOf)
          if (!message) continue
          const tally = await notify(userId, message)
          run.sent += 1
          run.phones += tally.sent
        } catch (error) {
          run.failed += 1
          onError?.(error)
          for (const send of sends) await reminders.release(send).catch(onError)
        }
      }
    }
    return run
  }
