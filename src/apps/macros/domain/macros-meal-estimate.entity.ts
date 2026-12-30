import { z } from 'zod'
import {
  AI_CONFIDENCES,
  FOOD_KINDS,
  FOOD_NAME_MAX_LENGTH,
  FOOD_PARTS_MAX,
  SERVED_IN,
  type AiConfidence,
  type FoodKind,
  type ServedIn,
} from './macros.constants'
import type { FoodPart } from './macros-food-part.entity'
import type { FoodBox } from './macros-thumbnail.entity'
import { nutritionSchema, scaleNutrition, type Nutrition } from './macros-nutrition.entity'

/**
 * The AI's guess at a meal, for the portion the photo shows (or the words describe). It is only a
 * starting point: the log sheet shows the range, takes off what was not eaten, and lets the
 * numbers be changed before anything is saved.
 */
export type MealEstimate = {
  /** False when the description or photo does not show food. */
  isFood: boolean
  name: string
  /**
   * What the AI thinks is on the plate, so a wrong guess is easy to spot. `grams` is its guess at
   * each part's weight (feedback of 16 Dec: closer to ChatGPT); left out when it gave none.
   */
  items: {
    name: string
    calories: number
    grams?: number
    kind?: FoodKind
    servedIn?: ServedIn
  }[]
  nutrition: Nutrition
  caloriesLow: number
  caloriesHigh: number
  confidence: AiConfidence
  /** One thing worth checking, such as "Was the rice a full plate?". */
  checkTip: string
  /** Where the food is in the photo, for the thumbnail; null without a photo or when unsure. */
  foodBox: FoodBox | null
}

const calories = nutritionSchema.shape.calories

/** The shape an estimate must have; the AI integration is held to it at the boundary. */
export const mealEstimateSchema = z.object({
  isFood: z.boolean(),
  name: z.string().trim().max(FOOD_NAME_MAX_LENGTH),
  items: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(FOOD_NAME_MAX_LENGTH),
        calories,
        grams: z.number().min(0).max(5000).optional(),
        kind: z.enum(FOOD_KINDS).optional(),
        servedIn: z.enum(SERVED_IN).optional(),
      }),
    )
    .max(FOOD_PARTS_MAX),
  nutrition: nutritionSchema,
  caloriesLow: calories,
  caloriesHigh: calories,
  confidence: z.enum(AI_CONFIDENCES),
  checkTip: z.string().trim().max(160),
  foodBox: z
    .object({
      x: z.number().min(0).max(1),
      y: z.number().min(0).max(1),
      width: z.number().min(0).max(1),
      height: z.number().min(0).max(1),
    })
    .nullable()
    .default(null),
})

/** Smallest food box worth framing, as a share of the photo's side; less is a guess. */
const MIN_BOX_SIDE = 0.05

/** A box inside the photo and big enough to frame, or null. */
const tidyBox = (box: FoodBox | null): FoodBox | null => {
  if (!box) return null
  const x = Math.min(Math.max(box.x, 0), 1)
  const y = Math.min(Math.max(box.y, 0), 1)
  const width = Math.min(box.width, 1 - x)
  const height = Math.min(box.height, 1 - y)
  return width >= MIN_BOX_SIDE && height >= MIN_BOX_SIDE ? { x, y, width, height } : null
}

/**
 * Keeps the range around the estimate, so "about 610, likely 520 to 700" always reads right, and
 * the food box inside the photo.
 */
export const tidyEstimate = (estimate: MealEstimate): MealEstimate => {
  const { calories: middle } = estimate.nutrition
  return {
    ...estimate,
    caloriesLow: Math.min(estimate.caloriesLow, middle),
    caloriesHigh: Math.max(estimate.caloriesHigh, middle),
    foodBox: tidyBox(estimate.foodBox),
  }
}

/** The estimate's numbers for the share of the food that was eaten, in percent. */
export const estimateForEaten = (estimate: MealEstimate, eatenPercent: number) => {
  const factor = eatenPercent / 100
  return {
    nutrition: scaleNutrition(estimate.nutrition, factor),
    caloriesLow: Math.round(estimate.caloriesLow * factor),
    caloriesHigh: Math.round(estimate.caloriesHigh * factor),
  }
}

/** The estimate's items as the parts an entry keeps. */
export const partsOf = (estimate: Pick<MealEstimate, 'items'>): FoodPart[] =>
  estimate.items.map(({ name, calories: kcal, grams, kind, servedIn }) => ({
    name,
    kind: kind ?? 'plain',
    servedIn: servedIn ?? 'plate',
    grams: grams ?? null,
    calories: kcal,
  }))

/** How the "how much did you eat" slider reads: "All of it", or "About 60%". */
export const eatenLabel = (eatenPercent: number) =>
  eatenPercent >= 100 ? 'All of it' : `About ${eatenPercent}%`
