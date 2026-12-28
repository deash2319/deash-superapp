import type { MoneyCard } from './money-card.entity'
import {
  addDays,
  clampedDayKey,
  dayKeyOf,
  daysInMonth,
  monthKeyOf,
  monthName,
  monthYearLabel,
  partsOf,
  shiftYearMonth,
} from './money-card-date.entity'

/**
 * The checks a card asks for: the bill each month, the annual fee waiver each year, and a new
 * card before the old one expires. Either of you can tick one off; it then stays done.
 */
export const CARD_CHECK_KINDS = ['bill', 'fee', 'expiry'] as const
export type CardCheckKind = (typeof CARD_CHECK_KINDS)[number]

/** How long an annual fee check stays on the list after its day, if nobody ticks it off. */
export const FEE_CHECK_OPEN_DAYS = 60
/** How far ahead "Coming up" looks. */
export const UPCOMING_DAYS = 30

/** A check someone ticked off: which card, which kind, and which month or year it was for. */
export type CardCheck = {
  id: string
  cardId: string
  kind: CardCheckKind
  /** `YYYY-MM` for a bill or an expiry, `YYYY` for an annual fee. */
  period: string
  doneBy: string
  doneAt: Date
}

/** One time a check comes round. */
export type CheckOccurrence = {
  cardId: string
  kind: CardCheckKind
  period: string
  /** The day it is due, `YYYY-MM-DD`. */
  dueOn: string
  /** The last day it stays on the To check list if nobody ticks it off. */
  openUntil: string
}

const billOn = (card: MoneyCard, year: number, month: number): CheckOccurrence | null => {
  if (card.billCheckDay === null) return null
  const dueOn = clampedDayKey(year, month, card.billCheckDay)
  const next = shiftYearMonth(year, month, 1)
  return {
    cardId: card.id,
    kind: 'bill',
    period: monthKeyOf(year, month),
    dueOn,
    // Until the next month's check takes its place.
    openUntil: addDays(clampedDayKey(next.year, next.month, card.billCheckDay), -1),
  }
}

const feeIn = (card: MoneyCard, year: number): CheckOccurrence | null => {
  if (card.feeCheck === null) return null
  const dueOn = clampedDayKey(year, card.feeCheck.month, card.feeCheck.day)
  const nextYear = clampedDayKey(year + 1, card.feeCheck.month, card.feeCheck.day)
  const windowEnd = addDays(dueOn, FEE_CHECK_OPEN_DAYS - 1)
  return {
    cardId: card.id,
    kind: 'fee',
    period: String(year),
    dueOn,
    openUntil: windowEnd < nextYear ? windowEnd : addDays(nextYear, -1),
  }
}

/** A month before the card runs out, so there is time to chase the new one. */
const expiryOf = (card: MoneyCard): CheckOccurrence | null => {
  if (card.expiry === null) return null
  const { year, month } = card.expiry
  const before = shiftYearMonth(year, month, -1)
  return {
    cardId: card.id,
    kind: 'expiry',
    period: monthKeyOf(year, month),
    dueOn: dayKeyOf(before.year, before.month, 1),
    openUntil: dayKeyOf(year, month, daysInMonth(year, month)),
  }
}

/**
 * Every time a card's checks come round near `today`: last, this and next month's bill; last,
 * this and next year's fee; and the expiry. Enough to find the open one and the next one.
 */
export const occurrencesNear = (card: MoneyCard, today: string): CheckOccurrence[] => {
  const { year, month } = partsOf(today)
  const months = [-1, 0, 1].map((by) => shiftYearMonth(year, month, by))
  return [
    ...months.map((at) => billOn(card, at.year, at.month)),
    ...[year - 1, year, year + 1].map((at) => feeIn(card, at)),
    expiryOf(card),
  ].filter((occurrence): occurrence is CheckOccurrence => occurrence !== null)
}

/** The tick-off for one occurrence, if someone made it. */
export const doneCheckFor = (occurrence: CheckOccurrence, checks: readonly CardCheck[]) =>
  checks.find(
    (check) =>
      check.cardId === occurrence.cardId &&
      check.kind === occurrence.kind &&
      check.period === occurrence.period,
  ) ?? null

/** A check on the screen: when it is due, and who ticked it off, if anyone did. */
export type CardCheckItem = CheckOccurrence & { done: CardCheck | null }

const byDue = (a: CheckOccurrence, b: CheckOccurrence) =>
  a.dueOn.localeCompare(b.dueOn) ||
  CARD_CHECK_KINDS.indexOf(a.kind) - CARD_CHECK_KINDS.indexOf(b.kind) ||
  a.cardId.localeCompare(b.cardId)

/** Checks due by today and not ticked off yet, oldest first. */
export const openChecks = (
  cards: readonly MoneyCard[],
  checks: readonly CardCheck[],
  today: string,
): CardCheckItem[] =>
  cards
    .flatMap((card) => occurrencesNear(card, today))
    .filter((occurrence) => occurrence.dueOn <= today && today <= occurrence.openUntil)
    .map((occurrence) => ({ ...occurrence, done: doneCheckFor(occurrence, checks) }))
    .filter((item) => item.done === null)
    .sort(byDue)

/** Checks due in the next 30 days, after today; one ticked off early says so. */
export const upcomingChecks = (
  cards: readonly MoneyCard[],
  checks: readonly CardCheck[],
  today: string,
): CardCheckItem[] => {
  const last = addDays(today, UPCOMING_DAYS)
  return cards
    .flatMap((card) => occurrencesNear(card, today))
    .filter((occurrence) => occurrence.dueOn > today && occurrence.dueOn <= last)
    .map((occurrence) => ({ ...occurrence, done: doneCheckFor(occurrence, checks) }))
    .sort(byDue)
}

/**
 * Each kind of check one card has, as it stands today: the one open now, or else the next one
 * coming, with whether it was ticked off. For the card's own sheet, where a tick can be undone.
 */
export const cardCheckStatus = (
  card: MoneyCard,
  checks: readonly CardCheck[],
  today: string,
): CardCheckItem[] => {
  const near = occurrencesNear(card, today)
  return CARD_CHECK_KINDS.flatMap((kind) => {
    const ofKind = near.filter((occurrence) => occurrence.kind === kind).sort(byDue)
    const current =
      ofKind.findLast((occurrence) => occurrence.dueOn <= today && today <= occurrence.openUntil) ??
      ofKind.find((occurrence) => occurrence.dueOn > today) ??
      ofKind.at(-1)
    return current ? [{ ...current, done: doneCheckFor(current, checks) }] : []
  })
}

/** Checks whose day is `day` and that nobody ticked off: what a reminder that morning is about. */
export const checksDueOn = (
  cards: readonly MoneyCard[],
  checks: readonly CardCheck[],
  day: string,
): CheckOccurrence[] =>
  cards
    .flatMap((card) => occurrencesNear(card, day))
    .filter((occurrence) => occurrence.dueOn === day && !doneCheckFor(occurrence, checks))
    .sort(byDue)

/** Whether a period text fits its kind: `YYYY-MM` for a bill or expiry, `YYYY` for a fee. */
export const isCheckPeriod = (kind: CardCheckKind, period: string) => {
  if (kind === 'fee') return /^\d{4}$/.test(period)
  const match = /^(\d{4})-(\d{2})$/.exec(period)
  return match !== null && Number(match[2]) >= 1 && Number(match[2]) <= 12
}

/** What a check asks, in words: "Check the March bill is paid". */
export const checkWords = (item: Pick<CheckOccurrence, 'kind' | 'period'>) => {
  if (item.kind === 'bill') {
    const { month } = partsOf(`${item.period}-01`)
    return `Check the ${monthName(month)} bill is paid`
  }
  if (item.kind === 'fee') return `Ask the bank to waive the ${item.period} annual fee`
  return `Check the new card came: this one expires at the end of ${monthYearLabel(item.period)}`
}

/** Where the card stands on its expiry, as the screen shows it. */
export type CardExpiryState = 'expired' | 'expiring' | 'valid' | 'unknown'

/** Expired once its month is over; expiring from a month before. */
export const cardExpiryState = (card: MoneyCard, today: string): CardExpiryState => {
  const expiry = expiryOf(card)
  if (!expiry) return 'unknown'
  if (today > expiry.openUntil) return 'expired'
  return today >= expiry.dueOn ? 'expiring' : 'valid'
}
