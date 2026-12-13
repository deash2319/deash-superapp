import { describe, expect, it } from 'vitest'
import { bodyWeightDraftSchema, latestBodyWeight } from './fitness-body-weight.entity'

describe('body weight', () => {
  it('picks the newest weigh-in', () => {
    const weights = [
      { id: 'a', personId: 'p1', measuredOn: '2026-12-01', weightKg: 72 },
      { id: 'b', personId: 'p1', measuredOn: '2026-12-10', weightKg: 71.4 },
    ]
    expect(latestBodyWeight(weights)?.id).toBe('b')
    expect(latestBodyWeight([])).toBeNull()
  })

  it('refuses unlikely weights', () => {
    expect(bodyWeightDraftSchema.safeParse({ measuredOn: '2026-12-12', weightKg: 5 }).success).toBe(
      false,
    )
  })
})
