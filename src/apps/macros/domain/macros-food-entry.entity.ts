import { z } from 'zod'
import {
  AI_CONFIDENCES,
  EATEN_PERCENT,
  ESTIMATE_SOURCES,
  FOOD_NAME_MAX_LENGTH,
  MEALS,
  NOTE_MAX_LENGTH,
  type AiConfidence,
  type EstimateSource,
  type Meal,
} from './macros.constants'
import { isDateKey, type DateKey } from './macros-day.entity'
import { foodPartsSchema, type FoodPart } from './macros-food-part.entity'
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
  /** How much of an AI-estimated food was eaten, in percent; null when typed by hand. */
  eatenPercent: number | null
  nutrition: Nutrition
  /** ADR-0002: 'ai' when the numbers started as an AI estimate, even if edited since. */
  estimateSource: EstimateSource
  aiConfidence: AiConfidence | null
  note: string | null
  /** What the meal was made of; null or left out when nobody said, as for older entries. */
  parts?: FoodPart[] | null
  /** The meal's thumbnail, `<yyyy>/<file>.jpg` inside the household's folder; null without one. */
  photoPath: string | null
  /** A short-lived address to show the thumbnail, filled in when entries are read. */
  photoUrl: string | null
}

/** The photo path format the database allows: a year folder and a file inside the household's. */
export const PHOTO_PATH_PATTERN = /^[0-9]{4}\/[a-z0-9-]+\.jpg$/

/**
 * Where a new meal photo goes: its year's folder, under a fresh id. Each photo is its own file,
 * written once, so changing a meal's photo never overwrites the old one.
 */
export const photoPathFor = (eatenOn: DateKey, photoId: string) =>
  `${eatenOn.slice(0, 4)}/${photoId}.jpg`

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
    eatenPercent: z
      .number()
      .int()
      .min(EATEN_PERCENT.min)
      .max(EATEN_PERCENT.max)
      .multipleOf(EATEN_PERCENT.step)
      .nullable(),
    nutrition: nutritionSchema,
    estimateSource: z.enum(ESTIMATE_SOURCES),
    aiConfidence: z.enum(AI_CONFIDENCES).nullable(),
    note: z
      .string()
      .trim()
      .max(NOTE_MAX_LENGTH)
      .nullable()
      .transform((note) => note || null),
    // Left out by a caller that knows nothing about parts: an edit then keeps what was there.
    parts: foodPartsSchema.nullable().optional(),
    // An entry logged again from the gallery points at the photo it was logged from.
    photoPath: z.string().regex(PHOTO_PATH_PATTERN).nullable().default(null),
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
  'name' | 'eatenPercent' | 'nutrition' | 'estimateSource' | 'aiConfidence' | 'parts'
>

/** The latest version of each differently named food, newest first. */
export const recentFoods = (entries: readonly FoodEntry[], limit: number): RecentFood[] => {
  const seen = new Set<string>()
  const recent: RecentFood[] = []
  for (const entry of entries.toSorted(byNewest)) {
    const key = entry.name.trim().toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    const { name, eatenPercent, nutrition, estimateSource, aiConfidence, parts } = entry
    recent.push({ name, eatenPercent, nutrition, estimateSource, aiConfidence, parts })
    if (recent.length === limit) break
  }
  return recent
}

/** Meals with a photo, newest first: the photo gallery. */
export const photoEntries = (entries: readonly FoodEntry[]) =>
  entries.filter((entry) => entry.photoPath !== null).toSorted(byNewest)
