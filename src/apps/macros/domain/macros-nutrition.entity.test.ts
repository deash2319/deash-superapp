import { describe, expect, it } from 'vitest'
import {
  caloriesFromMacros,
  nutritionSchema,
  scaleNutrition,
  sumNutrition,
} from './macros-nutrition.entity'

describe('nutrition', () => {
  it('adds foods together, keeping grams to one decimal', () => {
    expect(
      sumNutrition([
        { calories: 340, proteinG: 10.15, carbsG: 45, fatG: 12 },
        { calories: 610, proteinG: 28.1, carbsG: 75, fatG: 21 },
      ]),
    ).toEqual({ calories: 950, proteinG: 38.3, carbsG: 120, fatG: 33 })
  })

  it('scales a portion, rounding calories to whole numbers', () => {
    expect(scaleNutrition({ calories: 610, proteinG: 28, carbsG: 75, fatG: 21 }, 1.3)).toEqual({
      calories: 793,
      proteinG: 36.4,
      carbsG: 97.5,
      fatG: 27.3,
    })
  })

  it('works out calories from the macros', () => {
    expect(caloriesFromMacros({ calories: 0, proteinG: 10, carbsG: 20, fatG: 5 })).toBe(165)
  })

  it('refuses negative or fractional calories', () => {
    const base = { proteinG: 0, carbsG: 0, fatG: 0 }
    expect(nutritionSchema.safeParse({ ...base, calories: -1 }).success).toBe(false)
    expect(nutritionSchema.safeParse({ ...base, calories: 10.5 }).success).toBe(false)
  })
})
