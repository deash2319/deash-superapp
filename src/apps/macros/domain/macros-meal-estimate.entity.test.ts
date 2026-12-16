import { describe, expect, it } from 'vitest'
import {
  eatenLabel,
  estimateForEaten,
  tidyEstimate,
  type MealEstimate,
} from './macros-meal-estimate.entity'

const estimate: MealEstimate = {
  isFood: true,
  name: 'Chicken rice',
  items: [{ name: 'Rice', calories: 300 }],
  nutrition: { calories: 610, proteinG: 28, carbsG: 75, fatG: 21 },
  caloriesLow: 520,
  caloriesHigh: 700,
  confidence: 'medium',
  checkTip: 'Was the rice a full plate?',
}

describe('meal estimate', () => {
  it('scales the numbers and the range to how much was eaten', () => {
    expect(estimateForEaten(estimate, 75)).toEqual({
      nutrition: { calories: 458, proteinG: 21, carbsG: 56.3, fatG: 15.8 },
      caloriesLow: 390,
      caloriesHigh: 525,
    })
  })

  it('keeps the estimate as it is when all of it was eaten', () => {
    expect(estimateForEaten(estimate, 100).nutrition).toEqual(estimate.nutrition)
  })

  it('reads the share as words', () => {
    expect(eatenLabel(100)).toBe('All of it')
    expect(eatenLabel(40)).toBe('About 40%')
  })

  it('widens a range that misses the estimate', () => {
    const tidy = tidyEstimate({ ...estimate, caloriesLow: 650, caloriesHigh: 600 })
    expect([tidy.caloriesLow, tidy.caloriesHigh]).toEqual([610, 610])
  })
})
