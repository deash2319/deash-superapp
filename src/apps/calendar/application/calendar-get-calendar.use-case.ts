import type { Badge } from '../domain/calendar-badge.entity'
import type { CalendarEvent } from '../domain/calendar-event.entity'
import type { BadgeRepository } from './calendar-badge.repository'
import type { EventRepository } from './calendar-event.repository'
import type { SeenRepository } from './calendar-seen.repository'

/** Everything the screens show: who is looking, the badges, the events and what they have seen. */
export type CalendarData = {
  /** The signed-in household member. */
  userId: string
  badges: Badge[]
  events: CalendarEvent[]
  /** Events this person has acknowledged in the "new since you were last here" sheet. */
  seenEventIds: string[]
}

type GetCalendarDeps = {
  events: EventRepository
  badges: BadgeRepository
  seen: SeenRepository
  userId: string
}

/** Reads the whole calendar in one go; the views pick the days they need from it. */
export const getCalendar =
  ({ events, badges, seen, userId }: GetCalendarDeps) =>
  async (): Promise<CalendarData> => {
    const [badgeList, eventList, seenEventIds] = await Promise.all([
      badges.listLive(),
      events.listLive(),
      seen.listSeenEventIds(),
    ])
    return { userId, badges: badgeList, events: eventList, seenEventIds }
  }
