import { z } from 'zod'
import { KCAL_PER_GRAM } from './macros.constants'

/** Energy and the three macros of a food, a meal or a day. */
export type Nutrition = { calories: number; proteinG: number; carbsG: number; fatG: number }

const grams = z.number().min(0, 'Use 0 or more.').max(1000, 'That is more than 1 kg.')

export const nutritionSchema = z.object({
  calories: z.number().int('Use whole calories.').min(0, 'Use 0 or more.').max(10_000),
  proteinG: grams,
  carbsG: grams,
  fatG: grams,
})

export const ZERO_NUTRITION: Nutrition = { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 }

/** Grams are kept to one decimal place, calories to whole numbers. */
const roundGrams = (value: number) => Math.round(value * 10) / 10

export const addNutrition = (a: Nutrition, b: Nutrition): Nutrition => ({
  calories: a.calories + b.calories,
  proteinG: roundGrams(a.proteinG + b.proteinG),
  carbsG: roundGrams(a.carbsG + b.carbsG),
  fatG: roundGrams(a.fatG + b.fatG),
})

export const sumNutrition = (items: readonly Nutrition[]) =>
  items.reduce(addNutrition, ZERO_NUTRITION)

export const scaleNutrition = (nutrition: Nutrition, factor: number): Nutrition => ({
  calories: Math.round(nutrition.calories * factor),
  proteinG: roundGrams(nutrition.proteinG * factor),
  carbsG: roundGrams(nutrition.carbsG * factor),
  fatG: roundGrams(nutrition.fatG * factor),
})

/** Calories the three macros add up to; a check on numbers typed by hand. */
export const caloriesFromMacros = ({ proteinG, carbsG, fatG }: Nutrition) =>
  Math.round(
    proteinG * KCAL_PER_GRAM.proteinG + carbsG * KCAL_PER_GRAM.carbsG + fatG * KCAL_PER_GRAM.fatG,
  )
