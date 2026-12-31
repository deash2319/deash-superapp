/**
 * Mappers turn a database row (snake_case, numbers and dates as text) into the shapes the app
 * uses (camelCase, real numbers and Dates), and back. Rows are checked with zod on the way in,
 * so a changed column shows up as a clear error instead of a wrong number on screen.
 */
import { z } from 'zod'
import { AI_CONFIDENCES, ESTIMATE_SOURCES, MEALS } from '../domain/macros.constants'
import type { FoodEntry } from '../domain/macros-food-entry.entity'
import { foodPartsSchema } from '../domain/macros-food-part.entity'
import type { Targets } from '../domain/macros-target.entity'

// Postgres `numeric` can come back as text, so numbers are coerced.
const amount = z.coerce.number()

export const FOOD_ENTRY_COLUMNS =
  'id, person_id, eaten_on, eaten_at, meal, name, eaten_percent, calories, protein_g, carbs_g, fat_g, estimate_source, ai_confidence, note, photo_path, parts'

export const foodEntryRowSchema = z.object({
  id: z.string(),
  person_id: z.string(),
  eaten_on: z.string(),
  eaten_at: z.string(),
  meal: z.enum(MEALS),
  name: z.string(),
  // Optional so rows read before these columns existed still parse.
  eaten_percent: z.coerce.number().nullable().default(null),
  calories: amount,
  protein_g: amount,
  carbs_g: amount,
  fat_g: amount,
  estimate_source: z.enum(ESTIMATE_SOURCES),
  ai_confidence: z.enum(AI_CONFIDENCES).nullable(),
  note: z.string().nullable(),
  photo_path: z.string().nullable().default(null),
  // Parts an old version of the app cannot read are dropped, so the meal itself still shows.
  parts: foodPartsSchema.nullable().catch(null).default(null),
})

export type FoodEntryRow = z.input<typeof foodEntryRowSchema>

/** A row from `macros.food_entries` as the app's FoodEntry. */
export const toFoodEntry = (row: unknown): FoodEntry => {
  const parsed = foodEntryRowSchema.parse(row)
  return {
    id: parsed.id,
    personId: parsed.person_id,
    eatenOn: parsed.eaten_on,
    eatenAt: new Date(parsed.eaten_at),
    meal: parsed.meal,
    name: parsed.name,
    eatenPercent: parsed.eaten_percent,
    nutrition: {
      calories: parsed.calories,
      proteinG: parsed.protein_g,
      carbsG: parsed.carbs_g,
      fatG: parsed.fat_g,
    },
    estimateSource: parsed.estimate_source,
    aiConfidence: parsed.ai_confidence,
    note: parsed.note,
    photoPath: parsed.photo_path,
    photoUrl: null,
    ...(parsed.parts ? { parts: parsed.parts } : {}),
  }
}

/**
 * A FoodEntry as the columns to write. The household is added by the repository. The old
 * `portion` column is left out, so an edit keeps whatever an older row had there.
 */
export const fromFoodEntry = (entry: FoodEntry): FoodEntryRow => ({
  id: entry.id,
  person_id: entry.personId,
  eaten_on: entry.eatenOn,
  eaten_at: entry.eatenAt.toISOString(),
  meal: entry.meal,
  name: entry.name,
  eaten_percent: entry.eatenPercent,
  calories: entry.nutrition.calories,
  protein_g: entry.nutrition.proteinG,
  carbs_g: entry.nutrition.carbsG,
  fat_g: entry.nutrition.fatG,
  estimate_source: entry.estimateSource,
  ai_confidence: entry.aiConfidence,
  note: entry.note,
  photo_path: entry.photoPath,
  parts: entry.parts ?? null,
})

export const TARGET_COLUMNS = 'person_id, calories, protein_g, carbs_g, fat_g'

export const targetRowSchema = z.object({
  person_id: z.string(),
  calories: amount,
  protein_g: amount,
  carbs_g: amount,
  fat_g: amount,
})

export type TargetRow = z.input<typeof targetRowSchema>

/** A row from `macros.targets` as the app's Targets. */
export const toTargets = (row: unknown): Targets => {
  const parsed = targetRowSchema.parse(row)
  return {
    personId: parsed.person_id,
    calories: parsed.calories,
    proteinG: parsed.protein_g,
    carbsG: parsed.carbs_g,
    fatG: parsed.fat_g,
  }
}

/** Targets as the columns to write. */
export const fromTargets = (targets: Targets): TargetRow => ({
  person_id: targets.personId,
  calories: targets.calories,
  protein_g: targets.proteinG,
  carbs_g: targets.carbsG,
  fat_g: targets.fatG,
})
