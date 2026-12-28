import { describe, expect, it } from 'vitest'
import { burnedOn, calorieBar } from './macros-burn.entity'

describe('burnedOn', () => {
  it("adds up a local day's burns", () => {
    const burns = [
      { id: 'a', appSlug: 'fitness', burnedAt: new Date(2026, 11, 15, 7), kcal: 300 },
      { id: 'b', appSlug: 'fitness', burnedAt: new Date(2026, 11, 15, 19), kcal: 150 },
      { id: 'c', appSlug: 'fitness', burnedAt: new Date(2026, 11, 14, 23, 59), kcal: 500 },
    ]
    expect(burnedOn(burns, '2026-12-15')).toBe(450)
    expect(burnedOn(burns, '2026-12-13')).toBe(0)
  })
})

describe('calorieBar', () => {
  it('fills the bar with what was eaten, the top part burnt and the rest coloured', () => {
    const bar = calorieBar(2000, 400, 2000)
    expect(bar).toMatchObject({ net: 1600, isOnTarget: true })
    expect(bar.netWidth).toBeCloseTo(1600 / 2500)
    expect(bar.burnedWidth).toBeCloseTo(400 / 2500)
    expect(bar.targetAt).toBeCloseTo(0.8)
  })

  it('stretches to fit a day well over target', () => {
    const bar = calorieBar(3000, 200, 2000)
    expect(bar.netWidth + bar.burnedWidth).toBeCloseTo(1)
    expect(bar.isOnTarget).toBe(false)
  })

  it('never shows more burnt than eaten, and copes with nothing at all', () => {
    expect(calorieBar(100, 500, 2000)).toMatchObject({ net: 0, isOnTarget: true })
    expect(calorieBar(100, 500, 2000).burnedWidth).toBeCloseTo(100 / 2500)
    expect(calorieBar(0, 0, 0)).toMatchObject({ netWidth: 0, burnedWidth: 0 })
  })
})
