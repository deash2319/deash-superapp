import type { CardCheck, CardCheckKind } from '../domain/money-card-check.entity'
import type { ReminderRound } from '../domain/money-card-reminder.entity'
import type { MoneyCard } from '../domain/money-card.entity'

/** One household as the card reminder sender sees it. */
export type ReminderHousehold = {
  id: string
  memberIds: string[]
  /** Each member's name, for "Ash's Travel Miles". */
  names: ReadonlyMap<string, string>
  cards: MoneyCard[]
  checks: CardCheck[]
}

/** One reminder to one person, for one check and round. */
export type ReminderSend = {
  householdId: string
  userId: string
  cardId: string
  kind: CardCheckKind
  period: string
  round: ReminderRound
  /** The day it went out where that person is, `YYYY-MM-DD`. */
  forDate: string
}

/** What the scheduled sender reads and writes, across every household (ADR-0010). */
export type CardReminderRepository = {
  /** Each person's own time zone, by user id. Left out: people whose phone has not saved one. */
  listTimeZones: () => Promise<Map<string, string>>
  /** Every household with a live card that has a bill, fee or expiry check. */
  listHouseholds: () => Promise<ReminderHousehold[]>
  /** Records the send. True when this call recorded it, so two runs at once never both send. */
  claim: (send: ReminderSend) => Promise<boolean>
  /** Takes back a claim whose message could not be sent, so a later run can try it again. */
  release: (send: ReminderSend) => Promise<void>
}

/** Sends a message to a person's Money phones. The tally is how many phones it reached. */
export type ReminderNotifier = (
  userId: string,
  message: { title: string; body: string; url: string; tag: string },
) => Promise<{ sent: number; gone: number; failed: number }>
