import { addEvent } from '../application/calendar-add-event.use-case'
import { createMemoryBadgeRepository } from '../application/calendar-badge.memory-repository'
import type { BadgeRepository } from '../application/calendar-badge.repository'
import { deleteEvents } from '../application/calendar-delete-events.use-case'
import { createMemoryEventRepository } from '../application/calendar-event.memory-repository'
import type { EventRepository } from '../application/calendar-event.repository'
import { getCalendar, type CalendarData } from '../application/calendar-get-calendar.use-case'
import { markSeen } from '../application/calendar-mark-seen.use-case'
import { createMemoryMemberRepository } from '../application/calendar-member.memory-repository'
import type { MemberRepository } from '../application/calendar-member.repository'
import { moveOccurrence, putBackOccurrence } from '../application/calendar-move-occurrence.use-case'
import { moveSeries } from '../application/calendar-move-series.use-case'
import { restoreEvents } from '../application/calendar-restore-events.use-case'
import { saveBadge } from '../application/calendar-save-badge.use-case'
import { saveEvent } from '../application/calendar-save-event.use-case'
import { saveViewSettings } from '../application/calendar-save-view-settings.use-case'
import { createMemorySeenRepository } from '../application/calendar-seen.memory-repository'
import type { SeenRepository } from '../application/calendar-seen.repository'
import { setUpBadges } from '../application/calendar-set-up-badges.use-case'
import { skipDay } from '../application/calendar-skip-day.use-case'
import { unskipDay } from '../application/calendar-unskip-day.use-case'
import { createMemoryViewSettingsRepository } from '../application/calendar-view-settings.memory-repository'
import type { ViewSettingsRepository } from '../application/calendar-view-settings.repository'
import type { Clock, NewId } from '../application/calendar.ports'
import {
  createCalendarMocks,
  createEmptyCalendar,
  MOCK_MEMBERS,
} from '../infrastructure/calendar.mocks'
import type { Result } from '@/lib/result'
import type { CalendarError } from '../domain/calendar.constants'

export type { AddEventInput } from '../application/calendar-add-event.use-case'
export type { CalendarData } from '../application/calendar-get-calendar.use-case'
export type {
  MoveOccurrenceInput,
  PutBackOccurrenceInput,
} from '../application/calendar-move-occurrence.use-case'
export type { MoveSeriesInput } from '../application/calendar-move-series.use-case'
export type { SaveBadgeInput } from '../application/calendar-save-badge.use-case'
export type { SaveEventInput } from '../application/calendar-save-event.use-case'
export type { OccurrenceInput } from '../application/calendar-skip-day.use-case'
// The screens' tests and the sample mode build on these; the UI may only reach them through here.
export {
  createCalendarMocks,
  createEmptyCalendar,
  MOCK_BADGES,
  MOCK_PARTNER_ID,
  MOCK_USER_ID,
} from '../infrastructure/calendar.mocks'

export type CalendarRepositories = {
  events: EventRepository
  badges: BadgeRepository
  seen: SeenRepository
  settings: ViewSettingsRepository
  members: MemberRepository
}

type CalendarContainerOptions = { userId: string; newId?: NewId; now?: Clock }

/** Composition root: gives every use case the repositories it runs on (standards §7, D). */
export const createCalendarContainer = (
  repositories: CalendarRepositories,
  { userId, newId = () => crypto.randomUUID(), now = () => new Date() }: CalendarContainerOptions,
) => {
  const { events, badges, seen, settings, members } = repositories
  const setUp = setUpBadges({ badges, members, newId })
  const read = getCalendar({ events, badges, seen, settings, userId })
  return {
    /**
     * Reads the calendar. Only a new household, with no badges yet, gets its badges set up first
     * (then it reads again), so opening an existing calendar writes nothing.
     */
    load: async (): Promise<Result<CalendarData, CalendarError>> => {
      const data = await read()
      if (data.badges.length > 0) return { ok: true, value: data }
      await setUp()
      return { ok: true, value: await read() }
    },
    addEvent: addEvent({ events, badges, userId, now }),
    saveEvent: saveEvent({ events, badges }),
    deleteEvents: deleteEvents({ events }),
    restoreEvents: restoreEvents({ events }),
    skipDay: skipDay({ events }),
    unskipDay: unskipDay({ events }),
    moveOccurrence: moveOccurrence({ events, badges, userId, now }),
    putBackOccurrence: putBackOccurrence({ events }),
    moveSeries: moveSeries({ events }),
    saveBadge: saveBadge({ badges }),
    markSeen: markSeen({ seen }),
    saveViewSettings: saveViewSettings({ settings }),
  }
}

/**
 * What the screens call to read and save. The sample container and the server actions both
 * have this shape, so the screens do not know which one they are talking to.
 */
export type CalendarBackend = ReturnType<typeof createCalendarContainer>

/** What sample mode starts from: the sample calendar, or no events. */
export type CalendarMockStart = 'sample' | 'empty'

/** The same use cases on memory repositories, built in the browser; nothing is saved (ADR-0007). */
export const createMockCalendarContainer = (start: CalendarMockStart, now: Date) => {
  const seed = start === 'sample' ? createCalendarMocks(now) : createEmptyCalendar()
  return createCalendarContainer(
    {
      events: createMemoryEventRepository(seed.events),
      badges: createMemoryBadgeRepository(seed.badges),
      seen: createMemorySeenRepository(seed.seenEventIds),
      settings: createMemoryViewSettingsRepository(seed.viewSettings),
      members: createMemoryMemberRepository(MOCK_MEMBERS),
    },
    { userId: seed.userId },
  )
}
