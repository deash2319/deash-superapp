import { z } from 'zod'
import type { EventDraft } from './calendar-event.entity'
import { DAY_PERIODS, RECURRENCES } from './calendar.constants'

// For two people editing one event: what a save started from, and what is different now.

/**
 * An event as a screen showed it. Only its shape is checked: an old event that today's rules would
 * refuse still has to be recognised, or nobody could edit it into something they allow.
 */
export const eventSnapshotSchema = z.object({
  title: z.string(),
  badgeId: z.string(),
  isAllDay: z.boolean(),
  dayPeriod: z.enum(DAY_PERIODS).nullable(),
  startsAt: z.date(),
  endsAt: z.date().nullable(),
  recurrence: z.enum(RECURRENCES).nullable(),
  recursUntil: z.date().nullable(),
  location: z.string().nullable(),
  notes: z.string().nullable(),
  link: z.string().nullable(),
}) satisfies z.ZodType<EventDraft>

/** The parts of an event as the sheet shows them, in its order. */
export const EVENT_PARTS = ['title', 'who', 'when', 'repeats', 'location', 'notes', 'link'] as const
export type EventPart = (typeof EVENT_PARTS)[number]

/** Every field has a part, so a new field cannot be left out of the comparison. */
const PART_OF: Record<keyof EventDraft, EventPart> = {
  title: 'title',
  badgeId: 'who',
  isAllDay: 'when',
  dayPeriod: 'when',
  startsAt: 'when',
  endsAt: 'when',
  recurrence: 'repeats',
  recursUntil: 'repeats',
  location: 'location',
  notes: 'notes',
  link: 'link',
}

/** Imported events were stored untrimmed and a save trims, which is nobody's change. */
const comparable = (value: EventDraft[keyof EventDraft]) => {
  if (value instanceof Date) return value.getTime()
  return typeof value === 'string' ? value.trim() || null : value
}

/** What is different between two versions of an event, in words a person would use. */
export const changedParts = (a: EventDraft, b: EventDraft): EventPart[] => {
  const fields = Object.keys(PART_OF) as (keyof EventDraft)[]
  const changed = new Set(
    fields
      .filter((field) => comparable(a[field]) !== comparable(b[field]))
      .map((field) => PART_OF[field]),
  )
  return EVENT_PARTS.filter((part) => changed.has(part))
}

export const isSameDraft = (a: EventDraft, b: EventDraft) => changedParts(a, b).length === 0
