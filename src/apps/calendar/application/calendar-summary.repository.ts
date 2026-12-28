import type { Badge } from '../domain/calendar-badge.entity'
import type { CalendarEvent } from '../domain/calendar-event.entity'
import type { SummaryKind } from '../domain/calendar.constants'

/** One household as the summary sender sees it: who lives there and what is on. */
export type SummaryHousehold = {
  id: string
  memberIds: string[]
  badges: Badge[]
  events: CalendarEvent[]
}

/** One summary to one person, for the day it was sent on. */
export type SummarySend = {
  householdId: string
  userId: string
  kind: SummaryKind
  forDate: string
}

/** What the scheduled sender reads and writes, across every household (ADR-0010). */
export type SummaryRepository = {
  /** Each person's own time zone, by user id. Left out: people whose phone has not saved one. */
  listTimeZones: () => Promise<Map<string, string>>
  /**
   * Every household with a live event that may fall between two `YYYY-MM-DD` days (both
   * included) in a time zone: one-offs in that span, and every repeat.
   */
  listHouseholds: (
    firstDay: string,
    lastDay: string,
    timeZone: string,
  ) => Promise<SummaryHousehold[]>
  /** Records the send. True when this call recorded it, so two runs at once never both send. */
  claim: (send: SummarySend) => Promise<boolean>
  /** Takes back a claim whose message could not be sent, so another run can try it again. */
  release: (send: SummarySend) => Promise<void>
}

/** Sends a message to a person's Calendar phones. The tally is how many phones it reached. */
export type SummaryNotifier = (
  userId: string,
  message: { title: string; body: string; url: string; tag: string },
) => Promise<{ sent: number; gone: number; failed: number }>
