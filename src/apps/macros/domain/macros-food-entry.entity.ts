import { z } from 'zod'
import {
  AI_CONFIDENCES,
  ESTIMATE_SOURCES,
  FOOD_NAME_MAX_LENGTH,
  MEALS,
  NOTE_MAX_LENGTH,
  PORTIONS,
  type AiConfidence,
  type EstimateSource,
  type Meal,
  type Portion,
} from './macros.constants'
import { isDateKey, type DateKey } from './macros-day.entity'
import { nutritionSchema, type Nutrition } from './macros-nutrition.entity'

/** One food someone ate, with its numbers. */
export type FoodEntry = {
  id: string
  /** Who ate it; both of us can see it. */
  personId: string
  /** The local day it counts towards. */
  eatenOn: DateKey
  eatenAt: Date
  meal: Meal
  name: string
  /** The portion an AI estimate was scaled to; null when typed by hand. */
  portion: Portion | null
  nutrition: Nutrition
  /** ADR-0002: 'ai' when the numbers started as an AI estimate, even if edited since. */
  estimateSource: EstimateSource
  aiConfidence: AiConfidence | null
  note: string | null
}

/** What the log and edit sheets send: an entry without its id and owner. */
export const foodEntryDraftSchema = z
  .object({
    eatenOn: z.string().refine(isDateKey, 'Pick a day.'),
    eatenAt: z.date(),
    meal: z.enum(MEALS),
    name: z
      .string()
      .trim()
      .min(1, 'Name the food.')
      .max(FOOD_NAME_MAX_LENGTH, `Keep it under ${FOOD_NAME_MAX_LENGTH} letters.`),
    portion: z.enum(PORTIONS).nullable(),
    nutrition: nutritionSchema,
    estimateSource: z.enum(ESTIMATE_SOURCES),
    aiConfidence: z.enum(AI_CONFIDENCES).nullable(),
    note: z
      .string()
      .trim()
      .max(NOTE_MAX_LENGTH)
      .nullable()
      .transform((note) => note || null),
  })
  .refine((draft) => draft.aiConfidence === null || draft.estimateSource === 'ai', {
    message: 'Only an AI estimate has a confidence.',
    path: ['aiConfidence'],
  })

export type FoodEntryDraft = z.input<typeof foodEntryDraftSchema>

/** The meal a food most likely belongs to, from the time it was eaten. */
export const mealForTime = (time: Date): Meal => {
  const hour = time.getHours()
  if (hour >= 5 && hour < 11) return 'breakfast'
  if (hour >= 11 && hour < 15) return 'lunch'
  if (hour >= 17 && hour < 22) return 'dinner'
  return 'snack'
}

/** Newest first, so the day reads from the latest meal down. */
export const byNewest = (a: FoodEntry, b: FoodEntry) => b.eatenAt.getTime() - a.eatenAt.getTime()

/** A food eaten before, offered for a one-tap re-add. */
export type RecentFood = Pick<
  FoodEntry,
  'name' | 'portion' | 'nutrition' | 'estimateSource' | 'aiConfidence'
>

/** The latest version of each differently named food, newest first. */
export const recentFoods = (entries: readonly FoodEntry[], limit: number): RecentFood[] => {
  const seen = new Set<string>()
  const recent: RecentFood[] = []
  for (const entry of entries.toSorted(byNewest)) {
    const key = entry.name.trim().toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    const { name, portion, nutrition, estimateSource, aiConfidence } = entry
    recent.push({ name, portion, nutrition, estimateSource, aiConfidence })
    if (recent.length === limit) break
  }
  return recent
}
