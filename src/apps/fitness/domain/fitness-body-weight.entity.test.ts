import { describe, expect, it } from 'vitest'
import {
  bodyWeightDraftSchema,
  bodyWeightNear,
  latestBodyWeight,
} from './fitness-body-weight.entity'

describe('body weight', () => {
  it('picks the newest weigh-in', () => {
    const weights = [
      { id: 'a', personId: 'p1', measuredOn: '2026-12-01', weightKg: 72 },
      { id: 'b', personId: 'p1', measuredOn: '2026-12-10', weightKg: 71.4 },
    ]
    expect(latestBodyWeight(weights)?.id).toBe('b')
    expect(latestBodyWeight([])).toBeNull()
  })

  it('picks the weigh-in nearest a day, the later one when two are as near', () => {
    const weights = [
      { id: 'a', personId: 'p1', measuredOn: '2026-12-01', weightKg: 72 },
      { id: 'b', personId: 'p1', measuredOn: '2026-12-11', weightKg: 71 },
    ]
    expect(bodyWeightNear(weights, new Date(2026, 11, 3, 20))?.id).toBe('a')
    expect(bodyWeightNear(weights, new Date(2026, 11, 6, 9))?.id).toBe('b')
    expect(bodyWeightNear(weights, new Date(2027, 0, 20))?.id).toBe('b')
    expect(bodyWeightNear([], new Date())).toBeNull()
  })

  it('refuses unlikely weights', () => {
    expect(bodyWeightDraftSchema.safeParse({ measuredOn: '2026-12-12', weightKg: 5 }).success).toBe(
      false,
    )
  })
})
