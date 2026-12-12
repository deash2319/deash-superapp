import { WEAR_SEGMENT_KINDS } from './aligner.constants'
import { addDays, minutesBetween, startOfDay } from './aligner-day.entity'
import type { OutBreak } from './aligner-out-break.entity'

/** One stretch of a day: aligners in, or out during a break. */
export type WearSegment = {
  kind: (typeof WEAR_SEGMENT_KINDS)[number]
  from: Date
  to: Date
  /** The break behind an `out` stretch, so it can be edited. */
  breakId: string | null
  /** Still going on right now. */
  isLive: boolean
}

export type WearDay = { segments: WearSegment[]; wornMinutes: number; outMinutes: number }

type WearDayInput = {
  day: Date
  treatmentStartedAt: Date
  breaks: readonly OutBreak[]
  now: Date
}

const later = (a: Date, b: Date) => (a > b ? a : b)
const earlier = (a: Date, b: Date) => (a < b ? a : b)

const total = (segments: readonly WearSegment[], kind: WearSegment['kind']) =>
  segments
    .filter((segment) => segment.kind === kind)
    .reduce((sum, segment) => sum + minutesBetween(segment.from, segment.to), 0)

const makeSegment = (
  kind: WearSegment['kind'],
  from: Date,
  to: Date,
  breakId: string | null,
  now: Date,
): WearSegment => ({ kind, from, to, breakId, isLive: to.getTime() === now.getTime() })

/**
 * Splits one day into worn and out stretches. Aligners count as worn unless a break covers
 * the time, and only from the start of treatment up to now.
 */
export const wearDay = ({ day, treatmentStartedAt, breaks, now }: WearDayInput): WearDay => {
  const dayStart = startOfDay(day)
  const from = later(dayStart, treatmentStartedAt)
  const to = earlier(addDays(dayStart, 1), now)
  if (to <= from) return { segments: [], wornMinutes: 0, outMinutes: 0 }

  const outs = breaks
    .map((outBreak) => ({
      id: outBreak.id,
      from: later(outBreak.startedAt, from),
      to: earlier(outBreak.endedAt ?? now, to),
    }))
    .filter((out) => out.to > out.from)
    .sort((a, b) => a.from.getTime() - b.from.getTime())

  const segments: WearSegment[] = []
  let cursor = from
  for (const out of outs) {
    if (out.from > cursor) segments.push(makeSegment('in', cursor, out.from, null, now))
    segments.push(makeSegment('out', out.from, out.to, out.id, now))
    cursor = later(cursor, out.to)
  }
  if (to > cursor) segments.push(makeSegment('in', cursor, to, null, now))

  return { segments, wornMinutes: total(segments, 'in'), outMinutes: total(segments, 'out') }
}

/** How far through the daily goal the day is, from 0 to 1. */
export const goalProgress = (wornMinutes: number, goalHours: number) =>
  Math.min(1, wornMinutes / (goalHours * 60))
