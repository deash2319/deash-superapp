import { describe, expect, it } from 'vitest'
import { targetsSchema } from './macros-target.entity'

describe('targets', () => {
  it('accepts the design defaults', () => {
    expect(
      targetsSchema.safeParse({ calories: 2200, proteinG: 130, carbsG: 250, fatG: 70 }).success,
    ).toBe(true)
  })

  it('refuses a calorie target below 800', () => {
    expect(
      targetsSchema.safeParse({ calories: 799, proteinG: 100, carbsG: 100, fatG: 50 }).success,
    ).toBe(false)
  })
})
