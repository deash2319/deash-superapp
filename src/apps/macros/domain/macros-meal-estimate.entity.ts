import { z } from 'zod'
import { AI_CONFIDENCES, FOOD_NAME_MAX_LENGTH, type AiConfidence } from './macros.constants'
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
  /** What the AI thinks is on the plate, so a wrong guess is easy to spot. */
  items: { name: string; calories: number }[]
  nutrition: Nutrition
  caloriesLow: number
  caloriesHigh: number
  confidence: AiConfidence
  /** One thing worth checking, such as "Was the rice a full plate?". */
  checkTip: string
}

const calories = nutritionSchema.shape.calories

/** The shape an estimate must have; the AI integration is held to it at the boundary. */
export const mealEstimateSchema = z.object({
  isFood: z.boolean(),
  name: z.string().trim().max(FOOD_NAME_MAX_LENGTH),
  items: z
    .array(z.object({ name: z.string().trim().min(1).max(FOOD_NAME_MAX_LENGTH), calories }))
    .max(12),
  nutrition: nutritionSchema,
  caloriesLow: calories,
  caloriesHigh: calories,
  confidence: z.enum(AI_CONFIDENCES),
  checkTip: z.string().trim().max(160),
})

/** Keeps the range around the estimate, so "about 610, likely 520 to 700" always reads right. */
export const tidyEstimate = (estimate: MealEstimate): MealEstimate => {
  const { calories: middle } = estimate.nutrition
  return {
    ...estimate,
    caloriesLow: Math.min(estimate.caloriesLow, middle),
    caloriesHigh: Math.max(estimate.caloriesHigh, middle),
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

/** How the "how much did you eat" slider reads: "All of it", or "About 60%". */
export const eatenLabel = (eatenPercent: number) =>
  eatenPercent >= 100 ? 'All of it' : `About ${eatenPercent}%`
