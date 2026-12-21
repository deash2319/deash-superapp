import 'server-only'
import { getViewer } from '@/lib/auth/viewer'
import type { AssistantSource } from '@/lib/assistant/assistant.types'
import { wallClockIn } from '@/lib/time-zone/wall-clock'
import type { Badge } from '../domain/calendar-badge.entity'
import type { CalendarEvent } from '../domain/calendar-event.entity'
import { shiftDayKey, summaryItems } from '../domain/calendar-summary.entity'
import { createSupabaseBadgeRepository } from '../infrastructure/calendar-badge.supabase-repository'
import { createSupabaseEventRepository } from '../infrastructure/calendar-event.supabase-repository'

/** Days each read covers, counted from the asker's today. Kept small for the AI's data budget. */
export const ASK_WINDOWS = {
  upcoming: { from: 0, days: 15 },
  later: { from: 15, days: 76 },
  past: { from: -30, days: 30 },
} as const

type Window = { readonly from: number; readonly days: number }

/** The asker's calendar as the database lets them see it: every live event and badge. */
export type CalendarAskData = { userId: string; badges: Badge[]; events: CalendarEvent[] }

/**
 * Every event and badge, read as the person asking so row-level security decides what the
 * assistant sees. Read only: unlike the app's first load, it never sets up badges.
 */
const loadCalendar = async (timeZone: string): Promise<CalendarAskData> => {
  const viewer = await getViewer()
  if (!viewer.ok) throw new Error(`calendar: ask read failed: ${viewer.error}`)
  const db = { ...viewer.value, timeZone }
  const [badges, events] = await Promise.all([
    createSupabaseBadgeRepository(db).listLive(),
    createSupabaseEventRepository(db).listLive(),
  ])
  return { userId: viewer.value.userId, badges, events }
}

/** The `YYYY-MM-DD` days of a window, oldest first, from the asker's today. */
export const windowDays = (today: string, { from, days }: Window) =>
  Array.from({ length: days }, (_, index) => shiftDayKey(today, from + index))

const WHOSE = {
  asker: 'the person asking',
  other: 'the other person in the household',
  shared: 'both of you (shared)',
} as const

/** Which badge stands for whom, so the AI can tell "my", "Ash's" and "our" plans apart. */
export const badgeLegend = (badges: readonly Badge[], userId: string) =>
  [...badges]
    .sort((a, b) => a.position - b.position)
    .map((badge) => ({
      badge: badge.name,
      for:
        badge.memberId === null
          ? WHOSE.shared
          : badge.memberId === userId
            ? WHOSE.asker
            : WHOSE.other,
    }))

/** "Mon", from a `YYYY-MM-DD` day. */
const weekdayOf = (key: string) =>
  new Date(`${key}T00:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'short' })

/**
 * The plans on a window of days, in order, as the phone summaries list them, with the badge
 * legend. No ids, notes or links: only what answers need.
 */
export const summariseWindow = (
  { userId, badges, events }: CalendarAskData,
  today: string,
  window: Window,
  timeZone: string,
) => {
  const days = windowDays(today, window)
  const plans = summaryItems(events, badges, days, timeZone).map(({ day, time, title, badge }) => ({
    date: day,
    weekday: weekdayOf(day),
    time,
    title,
    badge,
  }))
  return {
    today,
    from: days[0] ?? today,
    to: days.at(-1) ?? today,
    badges: badgeLegend(badges, userId),
    plans,
  }
}

type AppNames = { slug: string; name: string }

/** What the Our Hub assistant may read from Calendar: every event from both of you. Read-only. */
export const createCalendarAssistantSource = ({ slug, name }: AppNames): AssistantSource => {
  const read = (window: Window) => async (context: { now: Date; timeZone: string }) => {
    const today = wallClockIn(context.timeZone, context.now).slice(0, 10)
    return summariseWindow(await loadCalendar(context.timeZone), today, window, context.timeZone)
  }
  return {
    slug,
    name,
    reads: [
      {
        id: 'calendar.upcoming',
        label: `${name}: next 2 weeks`,
        description:
          'Household calendar plans from today to 14 days ahead, for both people: each plan ' +
          'with its date, weekday, time (or all day, am, pm), title and badge, plus which badge ' +
          'is the person asking, the other person or shared. Use for today, tomorrow, this ' +
          'week, next week and "when is…" questions about the near future.',
        run: read(ASK_WINDOWS.upcoming),
      },
      {
        id: 'calendar.later',
        label: `${name}: later`,
        description:
          'Household calendar plans from 15 to 90 days ahead, for both people, with date, ' +
          'weekday, time, title and badge (which badge is whose is included). Use for plans ' +
          'next month or later.',
        run: read(ASK_WINDOWS.later),
      },
      {
        id: 'calendar.past',
        label: `${name}: last 30 days`,
        description:
          'Household calendar plans from the last 30 days (not today), for both people, with ' +
          'date, weekday, time, title and badge. Use for "when did we…" or "what did I do ' +
          'last week" questions.',
        run: read(ASK_WINDOWS.past),
      },
    ],
    suggestions: ["What's on this week?", 'When is our next plan together?'],
  }
}
