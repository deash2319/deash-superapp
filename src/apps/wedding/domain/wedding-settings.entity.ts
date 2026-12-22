import { z } from 'zod'
import { DEFAULT_TABLE_SEATS, MAX_DINNER_PAX, MAX_TABLE_SEATS } from './wedding.constants'
import { daysBetween, isDateKey, type DateKey } from './wedding-day.entity'

/**
 * The household's one settings row: the date, the budget, seats for a new table, and how many
 * people the dinner venue takes (null until set, ADR-0019), and the shared reply-by date.
 */
export type WeddingSettings = {
  weddingDate: DateKey | null
  budgetCents: number | null
  defaultTableSeats: number
  dinnerPaxLimit: number | null
  /** The shared reply-by date: guests can change their answers until this day. */
  replyBy: DateKey | null
}

export const DEFAULT_SETTINGS: WeddingSettings = {
  weddingDate: null,
  budgetCents: null,
  defaultTableSeats: DEFAULT_TABLE_SEATS,
  dinnerPaxLimit: null,
  replyBy: null,
}

export const settingsSchema = z.object({
  weddingDate: z.string().refine(isDateKey, 'Pick a date.').nullable(),
  budgetCents: z.number().int().min(0, 'The budget cannot be below zero.').nullable(),
  defaultTableSeats: z
    .number()
    .int()
    .min(1, 'A table needs at least one seat.')
    .max(MAX_TABLE_SEATS, `Up to ${MAX_TABLE_SEATS} seats.`),
  dinnerPaxLimit: z
    .number()
    .int('Use a whole number.')
    .min(1, 'The dinner takes at least one person.')
    .max(MAX_DINNER_PAX, `Up to ${MAX_DINNER_PAX} people.`)
    .nullable(),
  replyBy: z.string().refine(isDateKey, 'Pick a date.').nullable(),
})

/** Days from today to the wedding: 0 on the day, negative after it, null with no date set. */
export const daysToGo = (settings: WeddingSettings, today: DateKey) =>
  settings.weddingDate ? daysBetween(today, settings.weddingDate) : null

/** "142 days to go", "Tomorrow", "Today", "2 days ago", or null with no date. */
export const countdownLabel = (days: number | null) => {
  if (days === null) return null
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  if (days > 1) return `${days} days to go`
  return days === -1 ? '1 day ago' : `${-days} days ago`
}
