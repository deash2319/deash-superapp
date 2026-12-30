import type { Badge } from '../domain/calendar-badge.entity'
import { addDays, dateKey, startOfDay } from '../domain/calendar-day.entity'
import type { CalendarEvent } from '../domain/calendar-event.entity'
import { DEFAULT_VIEW_SETTINGS } from '../domain/calendar-view-settings.entity'
import type { CalendarData } from '../application/calendar-get-calendar.use-case'
import type { Member } from '../application/calendar-member.repository'

/** Sample data for tests, and for running the app in the browser when Supabase is not set up (ADR-0007). */
export const MOCK_USER_ID = 'member-deon'
export const MOCK_PARTNER_ID = 'member-ash'

/** The two sample people, as the household's member list gives them. */
export const MOCK_MEMBERS: readonly Member[] = [
  { id: MOCK_USER_ID, name: 'deon' },
  { id: MOCK_PARTNER_ID, name: 'ash' },
]

export const MOCK_BADGES: readonly Badge[] = [
  { id: 'badge-ash', memberId: MOCK_PARTNER_ID, name: 'ash', colour: '#1F8A70', position: 0 },
  { id: 'badge-deon', memberId: MOCK_USER_ID, name: 'deon', colour: '#5B5FEF', position: 1 },
  { id: 'badge-us', memberId: null, name: 'us', colour: '#C9A036', position: 2 },
]

type MockEvent = Partial<CalendarEvent> &
  Pick<CalendarEvent, 'id' | 'title' | 'badgeId' | 'startsAt'>

const event = (fields: MockEvent): CalendarEvent => ({
  isAllDay: false,
  dayPeriod: null,
  endsAt: null,
  recurrence: null,
  recursUntil: null,
  skippedDates: [],
  location: null,
  notes: null,
  link: null,
  createdBy: MOCK_USER_ID,
  createdAt: fields.startsAt,
  ...fields,
})

/** Builds the sample calendar around today, so it always has something coming up. */
export const createCalendarMocks = (now: Date): CalendarData => {
  const day = (offset: number, hour = 0, minute = 0) => {
    const date = addDays(startOfDay(now), offset)
    date.setHours(hour, minute, 0, 0)
    return date
  }
  const events = [
    event({
      id: 'mock-dinner',
      title: 'dinner date',
      badgeId: 'badge-us',
      startsAt: day(2, 19),
      endsAt: day(2, 21),
      location: 'Burnt Ends',
    }),
    event({
      id: 'mock-dentist',
      title: 'dentist',
      badgeId: 'badge-deon',
      startsAt: day(1),
      dayPeriod: 'pm',
    }),
    event({
      id: 'mock-gym',
      title: 'gym',
      badgeId: 'badge-ash',
      startsAt: day(-7, 7),
      endsAt: day(-7, 8),
      recurrence: 'weekly',
      skippedDates: [dateKey(day(7))],
      createdBy: MOCK_PARTNER_ID,
    }),
    event({
      id: 'mock-pottery',
      title: 'pottery class kiv',
      badgeId: 'badge-us',
      startsAt: day(4, 10),
    }),
    event({
      id: 'mock-flight',
      title: 'flight to bangkok',
      badgeId: 'badge-deon',
      startsAt: day(20, 8, 30),
      location: 'Changi T3',
    }),
    event({
      id: 'mock-holiday',
      title: 'beach holiday',
      badgeId: 'badge-us',
      isAllDay: true,
      startsAt: day(20),
      endsAt: day(25),
      notes: 'pack the snorkels',
    }),
    event({
      id: 'mock-offsite',
      title: 'team offsite',
      badgeId: 'badge-ash',
      isAllDay: true,
      startsAt: day(9),
      endsAt: day(9),
      createdBy: MOCK_PARTNER_ID,
    }),
    event({
      id: 'mock-birthday',
      title: "mum's birthday",
      badgeId: 'badge-us',
      isAllDay: true,
      startsAt: day(40),
      endsAt: day(40),
      recurrence: 'yearly',
      createdBy: MOCK_PARTNER_ID,
    }),
  ]
  return {
    userId: MOCK_USER_ID,
    badges: [...MOCK_BADGES],
    events,
    // The gym was seen already; the offsite and the birthday are new to Deon.
    seenEventIds: ['mock-gym'],
    viewSettings: DEFAULT_VIEW_SETTINGS,
  }
}

/** An empty calendar, to check the empty screens. */
export const createEmptyCalendar = (): CalendarData => ({
  userId: MOCK_USER_ID,
  badges: [...MOCK_BADGES],
  events: [],
  seenEventIds: [],
  viewSettings: DEFAULT_VIEW_SETTINGS,
})
