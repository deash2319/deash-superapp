// Rule-based parser for the quick-add box ("beach holiday, aug 10 to aug 15"). Free and offline.
// Ported from the old app's lib/parser.js; who an event is for now comes from the household's badges.
import type { Badge } from './calendar-badge.entity'
import { addDays, startOfDay } from './calendar-day.entity'
import { coversDay } from './calendar-day-events.entity'
import type { CalendarEvent, EventDraft } from './calendar-event.entity'
import { DEFAULT_START_HOUR, type DayPeriod, type Recurrence } from './calendar.constants'

/** Each weekday's full name or a short form: "wed", "thur", "thurs", "tues". */
const WEEKDAY_PATTERNS = [
  'sun(?:day)?',
  'mon(?:day)?',
  'tue(?:s(?:day)?)?',
  'wed(?:nesday)?',
  'thu(?:r(?:s(?:day)?)?)?',
  'fri(?:day)?',
  'sat(?:urday)?',
]
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const MONTH_PATTERN = MONTHS.join('|')
const SHARED_WORDS = /\bfor (both|us)\b|\btogether\b|\bjoint\b/
const CHANGE_WORDS =
  /^\s*(move|reschedule|postpone|rename|change|shift)\b|^\s*push\s+(back|forward|to)\b/i
// Dates the rules can't read, which would otherwise be half read ("day after tomorrow" as tomorrow).
const VAGUE_DATE_WORDS =
  /\bday after\b|\bin (a|an|one|two|three|four|\d+) (days?|weeks?|months?)\b|\b(this|next) (weekend|week|month)\b|\bweekend\b|\bend of\b/i
const QUESTION_WORDS =
  /^\s*(what|when|where|which|who|how|any|anything)\b|^\s*(do|does|did|is|are|am|have|has)\s+(i|we|you|there|anyone|anything|it)\b/i

/** Enough to redo an am/pm guess when the person picks the other half of the day. */
export type TimeGuess =
  | { kind: 'single'; rawHour1: number; min1: number; guessedPeriod1: DayPeriod }
  | {
      kind: 'range'
      rawHour1: number
      min1: number
      guessedPeriod1: DayPeriod
      rawHour2: number
      min2: number
      guessedPeriod2: DayPeriod
    }

export type QuickAdd = {
  kind: 'add'
  title: string
  badgeId: string
  isAllDay: boolean
  dayPeriod: DayPeriod | null
  /** Null when no date or time was found yet. */
  startsAt: Date | null
  endsAt: Date | null
  recurrence: Recurrence | null
  /** Set when an hour was typed without am or pm and had to be guessed. */
  timeGuess: TimeGuess | null
}

export type QuickCancel<E extends CalendarEvent = CalendarEvent> = {
  kind: 'cancel'
  date: Date | null
  titleRemainder: string
  matches: E[]
}

type ParseOptions = { now?: Date; selectedBadgeId: string; badges: readonly Badge[] }

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const absoluteDate = (now: Date, month: number, day: number) => {
  const date = new Date(now.getFullYear(), month, day)
  // A date already past this year means next year's.
  if (date < startOfDay(now)) date.setFullYear(now.getFullYear() + 1)
  return date
}

type Found<T> = T & { matched: string }

/** How often a typed day comes round: "friday" every week, "dec 20" every year, "today" never. */
type FoundDate = Found<{ date: Date; every: 'week' | 'year' | null }>

const extractDate = (now: Date, lower: string): FoundDate | null => {
  let m = lower.match(/\btomorrow\b/)
  if (m) return { date: addDays(startOfDay(now), 1), every: null, matched: m[0] }
  m = lower.match(/\btoday\b/)
  if (m) return { date: startOfDay(now), every: null, matched: m[0] }
  for (const [index, weekday] of WEEKDAY_PATTERNS.entries()) {
    m = lower.match(new RegExp(`\\b(next )?${weekday}\\b`))
    if (m) {
      let diff = (index - now.getDay() + 7) % 7
      if (diff === 0) diff = 7
      if (m[1]) diff += 7
      return { date: addDays(startOfDay(now), diff), every: 'week', matched: m[0] }
    }
  }
  m = lower.match(new RegExp(`\\b(\\d{1,2})(st|nd|rd|th)?\\s+(${MONTH_PATTERN})[a-z]*\\b`))
  if (m?.[1] && m[3]) {
    return {
      date: absoluteDate(now, MONTHS.indexOf(m[3]), Number(m[1])),
      every: 'year',
      matched: m[0],
    }
  }
  m = lower.match(new RegExp(`\\b(${MONTH_PATTERN})[a-z]*\\s+(\\d{1,2})(st|nd|rd|th)?\\b`))
  if (m?.[1] && m[2]) {
    return {
      date: absoluteDate(now, MONTHS.indexOf(m[1]), Number(m[2])),
      every: 'year',
      matched: m[0],
    }
  }
  return null
}

const shiftYear = (date: Date, by: number) => {
  const moved = new Date(date)
  moved.setFullYear(date.getFullYear() + by)
  return moved
}

/**
 * Each end of a range is read by itself, as the next time that day comes round, which can put the
 * end before the start. "dec 20 to jan 3" typed on 27 December already started, so its start goes
 * back a year; "monday to wednesday" typed on a Tuesday means the Wednesday after that Monday.
 */
const orderRange = (now: Date, first: FoundDate, second: FoundDate) => {
  const start = first.date
  let end = second.date
  if (end >= start) return { start, end }
  if (second.every === 'week') {
    while (end < start) end = addDays(end, 7)
    return { start, end }
  }
  if (first.every === 'year') {
    // Already on, or still to come: whichever start is nearer to now.
    const started = shiftYear(start, -1)
    if (now.getTime() - started.getTime() < start.getTime() - now.getTime()) {
      return { start: started, end }
    }
  }
  return { start, end: second.every === 'year' ? shiftYear(end, 1) : start }
}

const extractDateRange = (now: Date, lower: string) => {
  const first = extractDate(now, lower)
  if (!first) return null
  const after = lower.slice(lower.indexOf(first.matched) + first.matched.length)
  const connector = after.match(/^\s*(to|through|until|thru|-|–)\s*/)
  if (!connector?.[1]) return null
  const second = extractDate(now, after.slice(connector[0].length))
  if (!second) return null
  return {
    ...orderRange(now, first, second),
    matchedParts: [first.matched, connector[1], second.matched],
  }
}

// An hour, then an optional minute as "7:30", "7.30", "7 30" or run together "730"/"0730",
// then an optional am/pm. Backtracking on the hour is what splits "730" into 7 and 30.
const TIME_TOKEN = '(\\d{1,2})(?:[:.](\\d{2})|\\s+([0-5]\\d)|(\\d{2}))?\\s*(am|pm)?'

const readToken = (parts: readonly (string | undefined)[]) => {
  const [hour, colon, space, joined, ampm] = parts
  const minute = colon ?? space ?? joined
  return {
    h: Number(hour),
    min: minute === undefined ? 0 : Number(minute),
    ampm: ampm as DayPeriod | undefined,
  }
}

const to24 = (hour: number, period: DayPeriod) => {
  if (period === 'pm' && hour < 12) return hour + 12
  if (period === 'am' && hour === 12) return 0
  return hour
}

/** 13–23 and 0 can only be read one way, so there is nothing to ask. */
const isUnambiguousHour = (hour: number) => hour >= 13 || hour === 0

const extractTime = (lower: string) => {
  const m = lower.match(new RegExp(`\\b(at\\s+)?${TIME_TOKEN}\\b`))
  if (!m) return null
  const { h: rawHour, min, ampm } = readToken(m.slice(2, 7))
  if (rawHour > 23 || min > 59) return null
  let hour = rawHour
  const isAmbiguous = !ampm && !isUnambiguousHour(rawHour)
  if (ampm) hour = to24(rawHour, ampm)
  // Small bare numbers mean the afternoon ("dinner 7"), unless "at" was typed.
  else if (isAmbiguous && !m[1] && rawHour < 8) hour = rawHour + 12
  const guessedPeriod: DayPeriod = hour >= 12 ? 'pm' : 'am'
  return { hour, min, rawHour, isAmbiguous, guessedPeriod, matched: m[0] }
}

/**
 * "9-11am", "9 to 11am", "730-900", "7.30 to 9.45pm". When only one side has am/pm the other
 * borrows it, with a correction for ranges that cross noon ("11-1pm").
 */
const extractTimeRange = (lower: string) => {
  const m = lower.match(
    new RegExp(`\\b${TIME_TOKEN}\\s*(?:-|–|to|until|thru|through)\\s*${TIME_TOKEN}\\b`),
  )
  if (!m) return null
  const first = readToken(m.slice(1, 6))
  const second = readToken(m.slice(6, 11))
  if (first.h > 23 || second.h > 23 || first.min > 59 || second.min > 59) return null

  const fixed1 = !first.ampm && isUnambiguousHour(first.h)
  const fixed2 = !second.ampm && isUnambiguousHour(second.h)
  let period1 = first.ampm
  let period2 = second.ampm
  if (!period1 && !period2) {
    period1 = fixed1 || first.h < 8 ? 'pm' : 'am'
    period2 = fixed2 || second.h < 8 ? 'pm' : 'am'
  } else {
    if (!period1) {
      const other = period2 ?? 'am'
      period1 = fixed1 ? 'pm' : first.h > second.h ? (other === 'pm' ? 'am' : 'pm') : other
    }
    if (!period2) period2 = fixed2 ? 'pm' : period1
  }
  const isAmbiguous1 = !first.ampm && !fixed1
  const isAmbiguous2 = !second.ampm && !fixed2
  return {
    h1: fixed1 ? first.h : to24(first.h, period1),
    min1: first.min,
    h2: fixed2 ? second.h : to24(second.h, period2),
    min2: second.min,
    rawHour1: first.h,
    rawHour2: second.h,
    isAmbiguous: isAmbiguous1 || isAmbiguous2,
    guessedPeriod1: period1,
    guessedPeriod2: period2,
    matched: m[0],
  }
}

/** A bare "am" or "pm" pins the event to half of the day with no exact time. */
const extractPeriod = (lower: string) => {
  const m = lower.match(/\b(am|pm)\b/)
  return m?.[1] ? { period: m[1] as DayPeriod, matched: m[0] } : null
}

const extractRecurrence = (lower: string): Found<{ type: Recurrence }> | null => {
  let m = lower.match(/\bevery day\b|\bdaily\b/)
  if (m) return { type: 'daily', matched: m[0] }
  m = lower.match(new RegExp(`\\bevery (${WEEKDAY_PATTERNS.join('|')})\\b`))
  if (m) return { type: 'weekly', matched: m[0] }
  m = lower.match(/\bevery week\b|\bweekly\b/)
  if (m) return { type: 'weekly', matched: m[0] }
  m = lower.match(/\bevery month\b|\bmonthly\b/)
  if (m) return { type: 'monthly', matched: m[0] }
  m = lower.match(/\bevery year\b|\byearly\b|\bannually\b/)
  if (m) return { type: 'yearly', matched: m[0] }
  return null
}

/** "for <badge name>" or "for us/both", "together", "joint" picks who the event is for. */
const extractBadge = (lower: string, badges: readonly Badge[]) => {
  const named = badges.find((badge) =>
    new RegExp(`\\bfor ${escape(badge.name.toLowerCase())}\\b`).test(lower),
  )
  if (named) return named.id
  if (SHARED_WORDS.test(lower)) return badges.find((badge) => badge.memberId === null)?.id ?? null
  return null
}

const stripWords = (title: string, phrases: readonly string[]) =>
  phrases.reduce(
    (text, phrase) => (phrase ? text.replace(new RegExp(escape(phrase), 'i'), '') : text),
    title,
  )

const cleanTitle = (title: string, badges: readonly Badge[]) => {
  const names = ['both', 'us', ...badges.map((badge) => badge.name.toLowerCase())]
    .map(escape)
    .join('|')
  const cleaned = title
    .replace(/\ball day\b/gi, '')
    .replace(new RegExp(`\\bfor (${names})\\b`, 'gi'), '')
    .replace(/\btogether\b|\bjoint\b/gi, '')
    .replace(/[,:\-–]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return (cleaned || 'untitled').toLowerCase()
}

const atTime = (day: Date, hour: number, minute: number) => {
  const date = new Date(day)
  date.setHours(hour, minute, 0, 0)
  return date
}

/** The end of a timed event. "10pm-1am" ends the next day. */
const endAfter = (startsAt: Date, hour: number, minute: number) => {
  const end = atTime(startsAt, hour, minute)
  return end < startsAt ? addDays(end, 1) : end
}

/** Reads a typed line into a new event. Nothing is saved until the person presses Add. */
export const parseQuickAdd = (
  text: string,
  { now = new Date(), selectedBadgeId, badges }: ParseOptions,
): QuickAdd => {
  const original = text.trim()
  const lower = original.toLowerCase()
  const badgeId = extractBadge(lower, badges) ?? selectedBadgeId
  const recurrence = extractRecurrence(lower)
  // The title drops the repeat phrase first, so "every monday" and "monday" don't fight
  // over the same words. Dates and times are always read from the whole line.
  const titleBase = recurrence
    ? original.replace(new RegExp(escape(recurrence.matched), 'i'), '')
    : original
  const base = { kind: 'add' as const, badgeId, timeGuess: null }

  // Several days: "aug 10 to aug 15". A range can't also repeat.
  const range = extractDateRange(now, lower)
  if (range) {
    return {
      ...base,
      title: cleanTitle(stripWords(titleBase, range.matchedParts), badges),
      isAllDay: true,
      dayPeriod: null,
      startsAt: range.start,
      endsAt: range.end,
      recurrence: null,
    }
  }

  // One whole day: "all day tomorrow".
  if (/\ball day\b/.test(lower)) {
    const day = extractDate(now, lower)
    if (day) {
      return {
        ...base,
        title: cleanTitle(stripWords(titleBase, [day.matched]), badges),
        isAllDay: true,
        dayPeriod: null,
        startsAt: day.date,
        endsAt: day.date,
        recurrence: recurrence?.type ?? null,
      }
    }
  }

  const day = extractDate(now, lower)
  const rest = day ? lower.replace(day.matched, '') : lower
  const timeRange = extractTimeRange(rest)
  const time = timeRange ? null : extractTime(rest)
  const period = timeRange || time ? null : extractPeriod(rest)
  const onDay = day?.date ?? startOfDay(now)
  const matched = [day?.matched ?? '']

  let startsAt: Date | null = null
  let endsAt: Date | null = null
  let dayPeriod: DayPeriod | null = null
  if (timeRange) {
    startsAt = atTime(onDay, timeRange.h1, timeRange.min1)
    endsAt = endAfter(startsAt, timeRange.h2, timeRange.min2)
    matched.push(timeRange.matched)
  } else if (time) {
    startsAt = atTime(onDay, time.hour, time.min)
    matched.push(time.matched)
  } else if (period) {
    startsAt = onDay
    dayPeriod = period.period
    matched.push(period.matched)
  } else if (day || recurrence) {
    // A day with no time, or "every day" alone, starts at 9 am.
    startsAt = atTime(onDay, DEFAULT_START_HOUR, 0)
  }

  let timeGuess: TimeGuess | null = null
  if (timeRange?.isAmbiguous) {
    timeGuess = {
      kind: 'range',
      rawHour1: timeRange.rawHour1,
      min1: timeRange.min1,
      guessedPeriod1: timeRange.guessedPeriod1,
      rawHour2: timeRange.rawHour2,
      min2: timeRange.min2,
      guessedPeriod2: timeRange.guessedPeriod2,
    }
  } else if (time?.isAmbiguous) {
    timeGuess = {
      kind: 'single',
      rawHour1: time.rawHour,
      min1: time.min,
      guessedPeriod1: time.guessedPeriod,
    }
  }

  const words = matched.join(' ').split(' ').filter(Boolean)
  return {
    ...base,
    title: cleanTitle(stripWords(titleBase, words), badges),
    isAllDay: false,
    dayPeriod,
    startsAt,
    endsAt,
    recurrence: recurrence?.type ?? null,
    timeGuess,
  }
}

/** Applies the person's am/pm choice to a guessed time. */
export const confirmTimeGuess = (
  add: QuickAdd,
  choice1: DayPeriod,
  choice2: DayPeriod | null,
): QuickAdd => {
  const guess = add.timeGuess
  if (!guess || !add.startsAt) return add
  const startsAt = atTime(add.startsAt, to24(guess.rawHour1, choice1), guess.min1)
  const endsAt =
    guess.kind === 'range' && add.endsAt
      ? endAfter(startsAt, to24(guess.rawHour2, choice2 ?? guess.guessedPeriod2), guess.min2)
      : add.endsAt
  return { ...add, startsAt, endsAt, timeGuess: null }
}

/** "cancel dinner friday": finds the events it would remove (every repeat included). */
export const parseCancel = <E extends CalendarEvent>(
  text: string,
  { now = new Date(), events }: { now?: Date; events: readonly E[] },
): QuickCancel<E> => {
  const lower = text
    .trim()
    .toLowerCase()
    .replace(/^\s*(cancel|delete|remove)\b/, '')
    .trim()
  const day = extractDate(now, lower)
  const titleRemainder = (day ? lower.replace(day.matched, '') : lower)
    .replace(/[,:\-–]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const matches = events.filter(
    (event) =>
      (day ? coversDay(event, day.date) : true) &&
      (titleRemainder ? event.title.toLowerCase().includes(titleRemainder) : true),
  )
  return { kind: 'cancel', date: day?.date ?? null, titleRemainder, matches }
}

export const isCancelText = (text: string) => /^\s*(cancel|delete|remove)\b/i.test(text)

/** The quick-add box: "cancel …" removes, anything else adds. */
export const parseQuickText = <E extends CalendarEvent>(
  text: string,
  options: ParseOptions & { events: readonly E[] },
): QuickAdd | QuickCancel<E> =>
  isCancelText(text) ? parseCancel(text, options) : parseQuickAdd(text, options)

/**
 * Turns a parsed line into what gets saved, or null while no date or time was found.
 * A one-day all-day event ends on the day it starts, as in the old app.
 */
export const quickAddDraft = (add: QuickAdd): EventDraft | null => {
  if (!add.startsAt) return null
  return {
    title: add.title,
    badgeId: add.badgeId,
    isAllDay: add.isAllDay,
    dayPeriod: add.dayPeriod,
    startsAt: add.startsAt,
    endsAt: add.endsAt ?? (add.isAllDay ? add.startsAt : null),
    recurrence: add.recurrence,
    recursUntil: null,
    location: null,
    notes: null,
    link: null,
  }
}

/**
 * True when the rules can't be trusted with a line, so the AI reads it instead (and the person
 * confirms what it found): a question, a move or change, a date the rules can't read, a
 * cancel that matches no event or more than one, or an add with no date or time in it. Everything else stays instant and free.
 */
export const needsAi = (text: string, parsed: QuickAdd | QuickCancel) => {
  const trimmed = text.trim()
  if (!trimmed) return false
  if (trimmed.endsWith('?') || QUESTION_WORDS.test(trimmed)) return true
  if (CHANGE_WORDS.test(trimmed) || VAGUE_DATE_WORDS.test(trimmed)) return true
  if (parsed.kind === 'cancel') return parsed.matches.length !== 1
  return parsed.startsAt === null
}
