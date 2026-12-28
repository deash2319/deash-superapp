/** Shared wording for the feedback screens. */

export const OFFLINE_COPY = 'Could not reach the database. Check your connection and try again.'

export const GONE_COPY = 'That note is already gone.'

const shortDate = new Intl.DateTimeFormat('en-SG', { day: 'numeric', month: 'short' })

/** A date as the lists show it, such as "14 Dec". */
export const formatShortDate = (date: Date) => shortDate.format(date)
