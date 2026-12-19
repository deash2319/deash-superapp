import { formatLongDate, fromDateKey, toDateKey, type DateKey } from './wedding-day.entity'

/** Who is invited to what decides whether there is anything to answer. */
type Invited = { attendsChurch: boolean; attendsDinner: boolean }

/** Answers are open to anyone invited to something, up to and including the reply-by date. */
export const canAnswer = (guest: Invited, today: DateKey, replyBy: DateKey | null) =>
  (guest.attendsChurch || guest.attendsDinner) && (replyBy === null || today <= replyBy)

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

