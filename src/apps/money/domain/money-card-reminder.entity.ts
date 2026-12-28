import {
  checkWords,
  doneCheckFor,
  occurrencesNear,
  type CardCheck,
  type CheckOccurrence,
} from './money-card-check.entity'
import { addDays } from './money-card-date.entity'
import { cardLabel, type MoneyCard } from './money-card.entity'

/** The two times a check is brought up: on its day, and again 3 days later if nobody did it. */
export const REMINDER_ROUNDS = [0, 3] as const
export type ReminderRound = (typeof REMINDER_ROUNDS)[number]

/**
 * Reminders go from 9 AM where each person is. A run that comes late still sends, up to 9 PM,
 * so a missed half hour costs nothing, and nothing arrives in the night.
 */
export const REMINDER_FROM_MINUTES = 9 * 60
export const REMINDER_UNTIL_MINUTES = 21 * 60

/** Where people with no saved time zone are: the household is in Singapore. */
export const DEFAULT_REMINDER_TIME_ZONE = 'Asia/Singapore'

/** One check to bring up today, and whether it is the first time or the follow-up. */
export type DueReminder = CheckOccurrence & { round: ReminderRound }

/** The day and time a clock in `timeZone` shows at `now`. */
export const localClock = (now: Date, timeZone: string) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? '00'
  return {
    day: `${part('year')}-${part('month')}-${part('day')}`,
    minutes: Number(part('hour')) * 60 + Number(part('minute')),
  }
}

/** True when it is reminder time on that clock: from 9 AM to 9 PM. */
export const isReminderTime = (minutes: number) =>
  minutes >= REMINDER_FROM_MINUTES && minutes < REMINDER_UNTIL_MINUTES

/**
 * The checks to bring up on `day`: those due that day, and those due 3 days before that are
 * still open. A check either of you ticked off is never brought up.
 */
export const remindersDue = (
  cards: readonly MoneyCard[],
  checks: readonly CardCheck[],
  day: string,
): DueReminder[] =>
  REMINDER_ROUNDS.flatMap((round) =>
    cards.flatMap((card) =>
      occurrencesNear(card, day)
        .filter(
          (occurrence) =>
            addDays(occurrence.dueOn, round) === day &&
            day <= occurrence.openUntil &&
            !doneCheckFor(occurrence, checks),
        )
        .map((occurrence): DueReminder => ({ ...occurrence, round })),
    ),
  )

/** Lines a notification has room for before it says how many more there are. */
const MAX_LINES = 3

/** A notification for one person: whose card each check is on, and what it asks. */
export const reminderMessage = (
  reminders: readonly DueReminder[],
  cards: readonly MoneyCard[],
  recipientId: string,
  nameOf: (userId: string) => string,
) => {
  const lines = reminders.flatMap((reminder) => {
    const card = cards.find((candidate) => candidate.id === reminder.cardId)
    if (!card) return []
    const whose = card.ownerId === recipientId ? 'Your' : `${nameOf(card.ownerId)}'s`
    const words = checkWords(reminder)
    const ask = `${words.charAt(0).toLowerCase()}${words.slice(1)}`
    const still = reminder.round > 0 ? 'still to do: ' : ''
    return [`${whose} ${cardLabel(card)}: ${still}${ask}.`]
  })
  if (lines.length === 0) return null
  const shown = lines.slice(0, MAX_LINES)
  const more = lines.length - shown.length
  return {
    title: lines.length === 1 ? 'A card check for today' : `${lines.length} card checks for today`,
    body: more > 0 ? `${shown.join('\n')}\nAnd ${more} more in Money.` : shown.join('\n'),
    url: '/money/cards',
    tag: 'money-card-checks',
  }
}

/** The test notification sent from Settings. */
export const TEST_REMINDER = {
  title: 'Card reminders are on',
  body: 'This is how a card check will look, at 9 AM on the day it is due.',
  url: '/money/cards',
  tag: 'money-card-checks-test',
}
