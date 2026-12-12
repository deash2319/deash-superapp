import { describe, expect, it } from 'vitest'
import { estimateForPortion, tidyEstimate, type MealEstimate } from './macros-meal-estimate.entity'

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
  it('scales the numbers and the range to a portion', () => {
    expect(estimateForPortion(estimate, 'small')).toEqual({
      nutrition: { calories: 458, proteinG: 21, carbsG: 56.3, fatG: 15.8 },
      caloriesLow: 390,
      caloriesHigh: 525,
    })
  })

  it('widens a range that misses the estimate', () => {
    const tidy = tidyEstimate({ ...estimate, caloriesLow: 650, caloriesHigh: 600 })
    expect([tidy.caloriesLow, tidy.caloriesHigh]).toEqual([610, 610])
  })
})
