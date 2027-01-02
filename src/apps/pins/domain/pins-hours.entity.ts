import { z } from 'zod'
import { WEEKDAY_LABELS, WEEKDAYS, type Weekday } from './pins.constants'

const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
const spanSchema = z.strictObject({ open: timeSchema, close: timeSchema })
const daySchema = z.array(spanSchema).max(4)

/**
 * When a place is open. An empty day is closed; a day left out is unknown. A close at or before
 * its open is on the next day, so 18:00 to 02:00 runs past midnight and 00:00 to 00:00 is all day.
 */
export const hoursSchema = z.strictObject({
  mon: daySchema.optional(),
  tue: daySchema.optional(),
  wed: daySchema.optional(),
  thu: daySchema.optional(),
  fri: daySchema.optional(),
  sat: daySchema.optional(),
  sun: daySchema.optional(),
})
export type Hours = z.infer<typeof hoursSchema>
type Span = z.infer<typeof spanSchema>

/** A moment on the place's own clock. */
export type PlaceClock = { weekday: Weekday; minutes: number }

export const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))

const DAY_MINUTES = 24 * 60
const closesAt = ({ open, close }: Span) =>
  toMinutes(close) > toMinutes(open) ? toMinutes(close) : toMinutes(close) + DAY_MINUTES

const dayBefore = (day: Weekday): Weekday =>
  WEEKDAYS[(WEEKDAYS.indexOf(day) + WEEKDAYS.length - 1) % WEEKDAYS.length] ?? 'sun'

/** The clock from a wall-clock string (`YYYY-MM-DDTHH:mm…`), as `wallClockIn` gives it. */
export const placeClock = (wallClock: string): PlaceClock => {
  const day = new Date(`${wallClock.slice(0, 10)}T00:00:00Z`).getUTCDay()
  return {
    weekday: WEEKDAYS[(day + 6) % 7] ?? 'mon',
    minutes: toMinutes(wallClock.slice(11, 16)),
  }
}

/** Whether a place is open then. Anything not known for certain is `unknown`, never `closed`. */
export const openState = (hours: Hours | null, at: PlaceClock): 'open' | 'closed' | 'unknown' => {
  if (!hours) return 'unknown'
  const today = hours[at.weekday]
  const yesterday = hours[dayBefore(at.weekday)]
  const isIn = (span: Span, minutes: number) =>
    minutes >= toMinutes(span.open) && minutes < closesAt(span)
  if (today?.some((span) => isIn(span, at.minutes))) return 'open'
  if (yesterday?.some((span) => isIn(span, at.minutes + DAY_MINUTES))) return 'open'
  return today ? 'closed' : 'unknown'
}

/** "10:30am", "5pm", "midnight". */
export const clockLabel = (time: string) => {
  const minutes = toMinutes(time)
  if (minutes === 0) return 'midnight'
  const hour = Math.floor(minutes / 60)
  const rest = minutes % 60
  return `${hour % 12 || 12}${rest ? `:${String(rest).padStart(2, '0')}` : ''}${hour < 12 ? 'am' : 'pm'}`
}

const spansLabel = (spans: readonly Span[]) =>
  spans.length === 0
    ? 'Closed'
    : spans
        .map(({ open, close }) =>
          open === close ? 'All day' : `${clockLabel(open)}–${clockLabel(close)}`,
        )
        .join(', ')

/** The week, with neighbouring days that are alike put together: "Mon–Fri" "8am–2:30pm". */
export const hoursLines = (hours: Hours | null): { days: string; times: string }[] => {
  const known = WEEKDAYS.flatMap((day, index) => {
    const spans = hours?.[day]
    return spans ? [{ index, label: WEEKDAY_LABELS[day], times: spansLabel(spans) }] : []
  })
  const groups: { first: (typeof known)[number]; last: (typeof known)[number] }[] = []
  for (const day of known) {
    const group = groups.at(-1)
    if (group && group.last.index === day.index - 1 && group.last.times === day.times) {
      group.last = day
    } else {
      groups.push({ first: day, last: day })
    }
  }
  return groups.map(({ first, last }) => ({
    days:
      first === last
        ? first.label
        : first.index === 0 && last.index === 6
          ? 'Every day'
          : `${first.label}–${last.label}`,
    times: first.times,
  }))
}
