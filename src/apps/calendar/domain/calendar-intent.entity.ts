// The AI side of the quick-add box: what is sent, what comes back, and how a reply becomes
// something the person can confirm. The AI only ever proposes; nothing changes until they do.
import { z } from 'zod'
import type { Badge } from './calendar-badge.entity'
import { addDays, dateKey, fromDateKey, startOfDay } from './calendar-day.entity'
import {
  coversDay,
  eventDraftSchema,
  type CalendarEvent,
  type EventDraft,
} from './calendar-event.entity'
import { DEFAULT_START_HOUR, MAX_TITLE_LENGTH, RECURRENCES } from './calendar.constants'

/** How far ahead the AI can see the calendar. */
export const AI_LOOK_AHEAD_DAYS = 60
/** The most events sent with one line, nearest first, to keep requests small. */
export const AI_MAX_EVENTS = 150
/** The longest line the box sends to the AI. */
export const MAX_QUICK_TEXT_LENGTH = 300

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

/**
 * One event as the AI sees it: its id, title, who it is for and when. Locations, notes and
 * links are never sent, because free-tier requests may be read by Google (ADR-0002).
 */
export const aiEventSchema = z.object({
  id: z.string().min(1).max(100),
  title: z.string().max(MAX_TITLE_LENGTH),
  who: z.string().max(100),
  date: z.string().regex(DATE_KEY),
  endDate: z.string().regex(DATE_KEY).nullable(),
  time: z.string().regex(TIME).nullable(),
  endTime: z.string().regex(TIME).nullable(),
  allDay: z.boolean(),
  dayPeriod: z.enum(['am', 'pm']).nullable(),
  repeats: z.enum(RECURRENCES).nullable(),
})
export type AiEvent = z.infer<typeof aiEventSchema>

/** Everything sent to the server for one line. Dates and times are the household's local ones. */
export const quickTextRequestSchema = z.object({
  text: z.string().trim().min(1).max(MAX_QUICK_TEXT_LENGTH),
  today: z.string().regex(DATE_KEY),
  weekday: z.string().max(20),
  time: z.string().regex(TIME),
  badges: z.array(z.string().max(100)).max(10),
  selectedBadge: z.string().max(100),
  events: z.array(aiEventSchema).max(AI_MAX_EVENTS),
})
export type QuickTextRequest = z.infer<typeof quickTextRequestSchema>

export const INTENT_KINDS = ['add', 'edit', 'delete', 'find', 'unclear'] as const

/**
 * The AI's reading of a line. Flat, with empty strings for "not given", because that is the
 * shape Gemini fills most reliably. `resolveProposal` checks it against the real calendar.
 */
export const intentProposalSchema = z.object({
  kind: z
    .enum(INTENT_KINDS)
    .describe(
      'add: a new event. edit: change or move an existing one. delete: remove one. find: a question about the calendar. unclear: you cannot tell what is meant.',
    ),
  eventId: z
    .string()
    .max(100)
    .describe('For edit or delete: the id of an existing event from the list. Empty otherwise.'),
  deleteScope: z
    .enum(['series', 'one'])
    .describe('For delete of a repeating event: one removes only occurrenceDate, series all.'),
  occurrenceDate: z
    .string()
    .max(10)
    .describe('For delete with deleteScope one: the day to remove, YYYY-MM-DD. Empty otherwise.'),
  title: z
    .string()
    .max(MAX_TITLE_LENGTH)
    .describe(
      'For add: a short lower-case title without date or time words. For edit: a new title only if renamed, else empty.',
    ),
  badgeName: z
    .string()
    .max(100)
    .describe('Who it is for, one of the badge names. Empty to keep the current one.'),
  date: z.string().max(10).describe('Start day, YYYY-MM-DD. For edit: empty if the day stays.'),
  endDate: z
    .string()
    .max(10)
    .describe('Last day of a multi-day all-day event, YYYY-MM-DD, else empty.'),
  startTime: z
    .string()
    .max(5)
    .describe(
      'Start time, 24-hour HH:MM. Empty for all-day or am/pm-only events, or to keep the time.',
    ),
  endTime: z.string().max(5).describe('End time, 24-hour HH:MM, else empty.'),
  isAllDay: z.boolean().describe('True for an all-day or multi-day event.'),
  dayPeriod: z
    .enum(['am', 'pm', 'none'])
    .describe('am or pm for an event with only a half of the day and no exact time.'),
  recurrence: z
    .enum(['none', ...RECURRENCES])
    .describe('How a new event repeats. For edit, none keeps the current repeat.'),
  matchingEventIds: z
    .array(z.string().max(100))
    .max(20)
    .describe('For find: ids of the events that answer the question.'),
  message: z
    .string()
    .max(300)
    .describe('For find: a one-sentence answer. For unclear: one short question back. Else empty.'),
})
export type IntentProposal = z.infer<typeof intentProposalSchema>

/** What the confirm card shows. Every kind but `find` and `unclear` waits for the person's yes. */
/** Expected reasons a line could not be turned into an action, in terms the box can show. */
export type QuickTextError =
  'invalid-input' | 'signed-out' | 'not-configured' | 'busy' | 'unsure' | 'failed'

export type CalendarIntent =
  | { kind: 'add'; draft: EventDraft }
  | { kind: 'edit'; event: CalendarEvent; draft: EventDraft }
  | { kind: 'delete'; event: CalendarEvent }
  | { kind: 'delete-one'; event: CalendarEvent; day: Date }
  | { kind: 'find'; message: string; events: CalendarEvent[] }
  | { kind: 'unclear'; message: string }

const pad = (value: number) => String(value).padStart(2, '0')
const clockTime = (date: Date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`

/** An event as the AI sees it. */
export const toAiEvent = (event: CalendarEvent, badges: readonly Badge[]): AiEvent => {
  const timed = !event.isAllDay && !event.dayPeriod
  return {
    id: event.id,
    title: event.title,
    who: badges.find((badge) => badge.id === event.badgeId)?.name ?? '',
    date: dateKey(event.startsAt),
    endDate: event.isAllDay && event.endsAt ? dateKey(event.endsAt) : null,
    time: timed ? clockTime(event.startsAt) : null,
    endTime: timed && event.endsAt ? clockTime(event.endsAt) : null,
    allDay: event.isAllDay,
    dayPeriod: event.dayPeriod,
    repeats: event.recurrence,
  }
}

const fallsWithin = (event: CalendarEvent, from: Date, days: number) =>
  Array.from({ length: days }, (_, offset) => addDays(from, offset)).some((day) =>
    coversDay(event, day),
  )

type RequestOptions = {
  now: Date
  events: readonly CalendarEvent[]
  badges: readonly Badge[]
  selectedBadgeId: string
}

/**
 * The one line plus the little the AI needs to read it: today's date, the badge names, and
 * the titles and times of events from yesterday to 60 days ahead (yesterday, so "move
 * yesterday's run" still works). Nothing else about the household leaves the browser.
 */
export const buildQuickTextRequest = (
  text: string,
  { now, events, badges, selectedBadgeId }: RequestOptions,
): QuickTextRequest => {
  const from = addDays(startOfDay(now), -1)
  const nearby = events
    .filter((event) => fallsWithin(event, from, AI_LOOK_AHEAD_DAYS + 1))
    .slice(0, AI_MAX_EVENTS)
  return {
    text: text.trim().slice(0, MAX_QUICK_TEXT_LENGTH),
    today: dateKey(now),
    weekday: now.toLocaleDateString('en-US', { weekday: 'long' }),
    time: clockTime(now),
    badges: badges.map((badge) => badge.name),
    selectedBadge: badges.find((badge) => badge.id === selectedBadgeId)?.name ?? '',
    events: nearby.map((event) => toAiEvent(event, badges)),
  }
}

const UNSURE = { ok: false, error: 'unsure' } as const
const DEFAULT_QUESTION = "I couldn't work that out. Can you say it another way?"

const validDay = (key: string) => DATE_KEY.test(key) && dateKey(fromDateKey(key)) === key
const validTime = (time: string) => TIME.test(time)

const badgeFor = (name: string, badges: readonly Badge[]) =>
  name ? badges.find((badge) => badge.name.toLowerCase() === name.trim().toLowerCase()) : undefined

type Timing = Pick<EventDraft, 'isAllDay' | 'dayPeriod' | 'startsAt' | 'endsAt'>

/** The proposal's own day and time, or null when it gave none it could use. */
const timingFrom = (proposal: IntentProposal, keep: CalendarEvent | null): Timing | null => {
  const { date, endDate, startTime, endTime, isAllDay, dayPeriod } = proposal
  if (!validDay(date)) return null
  if (isAllDay) {
    const last = validDay(endDate) ? endDate : date
    return {
      isAllDay: true,
      dayPeriod: null,
      startsAt: fromDateKey(date),
      endsAt: fromDateKey(last),
    }
  }
  if (dayPeriod !== 'none' && !validTime(startTime)) {
    return { isAllDay: false, dayPeriod, startsAt: fromDateKey(date), endsAt: null }
  }
  if (validTime(startTime)) {
    const startsAt = fromDateKey(date, startTime)
    const endsOn = validDay(endDate) ? endDate : date
    let endsAt = validTime(endTime) ? fromDateKey(endsOn, endTime) : null
    // "10pm to 1am" ends the next day. Any other end before the start is a misreading, refused below.
    const isLateNight = endsOn === date && startsAt.getHours() >= 12 && endTime < '12:00'
    if (endsAt && isLateNight) endsAt = addDays(endsAt, 1)
    // A moved event keeps its length when only the start was given.
    if (!endsAt && keep && !keep.isAllDay && !keep.dayPeriod && keep.endsAt) {
      endsAt = new Date(startsAt.getTime() + keep.endsAt.getTime() - keep.startsAt.getTime())
    }
    return { isAllDay: false, dayPeriod: null, startsAt, endsAt }
  }
  // A day with no time: a moved event keeps its kind and time of day; a new one starts at 9 am.
  if (keep) {
    const shift = fromDateKey(date).getTime() - startOfDay(keep.startsAt).getTime()
    return {
      isAllDay: keep.isAllDay,
      dayPeriod: keep.dayPeriod,
      startsAt: new Date(keep.startsAt.getTime() + shift),
      endsAt: keep.endsAt ? new Date(keep.endsAt.getTime() + shift) : null,
    }
  }
  return {
    isAllDay: false,
    dayPeriod: null,
    startsAt: fromDateKey(date, `${pad(DEFAULT_START_HOUR)}:00`),
    endsAt: null,
  }
}

const draftOf = (event: CalendarEvent): EventDraft => ({
  title: event.title,
  badgeId: event.badgeId,
  isAllDay: event.isAllDay,
  dayPeriod: event.dayPeriod,
  startsAt: event.startsAt,
  endsAt: event.endsAt,
  recurrence: event.recurrence,
  recursUntil: event.recursUntil,
  location: event.location,
  notes: event.notes,
  link: event.link,
})

const checked = (draft: EventDraft) => {
  const result = eventDraftSchema.safeParse(draft)
  return result.success ? result.data : null
}

type ResolveOptions = {
  events: readonly CalendarEvent[]
  badges: readonly Badge[]
  selectedBadgeId: string
}

/**
 * Checks the AI's proposal against the real calendar: ids must exist, dates must be real and
 * the result must pass the same rules as the event sheet. Anything else counts as unsure.
 */
export const resolveProposal = (
  proposal: IntentProposal,
  { events, badges, selectedBadgeId }: ResolveOptions,
): { ok: true; value: CalendarIntent } | { ok: false; error: 'unsure' } => {
  const event = events.find((item) => item.id === proposal.eventId) ?? null
  const message = proposal.message.trim()

  switch (proposal.kind) {
    case 'add': {
      const title = proposal.title.trim().toLowerCase()
      const timing = timingFrom(proposal, null)
      if (!title || !timing) return UNSURE
      const recurrence = proposal.recurrence === 'none' ? null : proposal.recurrence
      const draft = checked({
        title,
        badgeId: badgeFor(proposal.badgeName, badges)?.id ?? selectedBadgeId,
        ...timing,
        recurrence:
          timing.endsAt && timing.isAllDay && timing.endsAt > timing.startsAt ? null : recurrence,
        recursUntil: null,
        location: null,
        notes: null,
        link: null,
      })
      return draft ? { ok: true, value: { kind: 'add', draft } } : UNSURE
    }
    case 'edit': {
      if (!event) return UNSURE
      const before = draftOf(event)
      const timing = validDay(proposal.date) ? timingFrom(proposal, event) : null
      const draft = checked({
        ...before,
        ...(timing ?? {}),
        title: proposal.title.trim().toLowerCase() || before.title,
        badgeId: badgeFor(proposal.badgeName, badges)?.id ?? before.badgeId,
        recurrence: proposal.recurrence === 'none' ? before.recurrence : proposal.recurrence,
      })
      if (!draft) return UNSURE
      const unchanged = JSON.stringify(draft) === JSON.stringify(checked(before))
      return unchanged ? UNSURE : { ok: true, value: { kind: 'edit', event, draft } }
    }
    case 'delete': {
      if (!event) return UNSURE
      if (proposal.deleteScope === 'one' && event.recurrence) {
        if (!validDay(proposal.occurrenceDate)) return UNSURE
        const day = fromDateKey(proposal.occurrenceDate)
        if (!coversDay(event, day)) return UNSURE
        return { ok: true, value: { kind: 'delete-one', event, day } }
      }
      return { ok: true, value: { kind: 'delete', event } }
    }
    case 'find': {
      const found = proposal.matchingEventIds
        .map((id) => events.find((item) => item.id === id))
        .filter((item): item is CalendarEvent => item !== undefined)
      if (!message && found.length === 0) return UNSURE
      return {
        ok: true,
        value: { kind: 'find', message: message || 'Here is what I found.', events: found },
      }
    }
    case 'unclear':
      return { ok: true, value: { kind: 'unclear', message: message || DEFAULT_QUESTION } }
  }
}
