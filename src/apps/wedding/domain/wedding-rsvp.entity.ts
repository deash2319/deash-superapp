import { dinnerPlanOf } from './wedding-dinner.entity'
import {
  addDaysToKey,
  formatLongDate,
  fromDateKey,
  toDateKey,
  type DateKey,
} from './wedding-day.entity'
import type { Guest } from './wedding-invite.entity'
import { WAITLIST_REPLY_DAYS } from './wedding.constants'

/** Their own reply-by date if they have one, otherwise the shared one in Settings (ADR-0020). */
export const replyByFor = (guest: Pick<Guest, 'replyBy'>, shared: DateKey | null) =>
  guest.replyBy ?? shared

/** An event can be answered by someone invited to it, up to and including the reply-by date. */
export const canAnswer = (isInvited: boolean, today: DateKey, replyBy: DateKey | null) =>
  isInvited && (replyBy === null || today <= replyBy)

const MONTH = new Intl.DateTimeFormat('en-SG', { month: 'long', year: 'numeric' })

/** "June 2027". */
export const formatMonth = (key: DateKey) => MONTH.format(fromDateKey(key))

/**
 * The warm line for a maybe whose check-back month falls after the reply-by date, or null when
 * the month is in time.
 */
export const checkBackNote = (checkBackOn: DateKey, replyBy: DateKey | null) => {
  if (replyBy === null || checkBackOn <= replyBy) return null
  return `We'd love to have you there, so we'll check in with you in ${formatMonth(checkBackOn)}. Just so you know, we're asking everyone to reply by ${formatLongDate(replyBy)}, so let's have a chat then.`
}

/** The first of each month from next month on: the choices for "check back with me in". */
export const checkBackMonths = (today: DateKey, count: number): DateKey[] => {
  const first = fromDateKey(today)
  first.setDate(1)
  return Array.from({ length: count }, (_, index) =>
    toDateKey(new Date(first.getFullYear(), first.getMonth() + index + 1, 1)),
  )
}

/**
 * The months a dinner maybe can pick: never after their reply-by date, because someone on the
 * waitlist may be waiting for the seat. Any month with no date set (ADR-0020).
 */
export const dinnerCheckBackMonths = (today: DateKey, count: number, replyBy: DateKey | null) =>
  checkBackMonths(today, count).filter((month) => replyBy === null || month <= replyBy)

/**
 * People in for dinner who haven't said yes or no by their reply-by date: Deon keeps or releases
 * each seat; nothing is released by itself.
 */
export const overdueForDinner = (
  guests: readonly Guest[],
  today: DateKey,
  shared: DateKey | null,
) =>
  guests.filter((guest) => {
    if (dinnerPlanOf(guest) !== 'in') return false
    if (guest.dinnerRsvp !== 'waiting' && guest.dinnerRsvp !== 'maybe') return false
    const replyBy = replyByFor(guest, shared)
    return replyBy !== null && today > replyBy
  })

/**
 * The personal reply-by date given when someone leaves the waitlist. Invited in: 14 days from
 * today. Made church only: 14 days if that is later than the shared date, otherwise null, so the
 * shared date applies.
 */
export const waitlistReplyBy = (
  plan: 'in' | 'out',
  today: DateKey,
  shared: DateKey | null,
): DateKey | null => {
  const fortnight = addDaysToKey(today, WAITLIST_REPLY_DAYS)
  if (plan === 'in' || shared === null || fortnight > shared) return fortnight
  return null
}
