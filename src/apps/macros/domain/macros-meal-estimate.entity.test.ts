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
  foodBox: null,
}

describe('meal estimate', () => {
  it('keeps the food box inside the photo, and drops one too small to frame', () => {
    const box = (x: number, y: number, width: number, height: number) =>
      tidyEstimate({ ...estimate, foodBox: { x, y, width, height } }).foodBox
    expect(box(0.2, 0.3, 0.5, 0.4)).toEqual({ x: 0.2, y: 0.3, width: 0.5, height: 0.4 })
    expect(box(0.8, 0.8, 0.5, 0.5)).toEqual({
      x: 0.8,
      y: 0.8,
      width: expect.closeTo(0.2),
      height: expect.closeTo(0.2),
    })
    expect(box(0, 0, 0, 0)).toBeNull()
    expect(box(0.99, 0.5, 0.5, 0.5)).toBeNull()
  })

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
