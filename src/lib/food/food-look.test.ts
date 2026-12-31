import { describe, expect, it } from 'vitest'
import { describeKinds, kindShares, type FoodLookPart } from './food-look'

const part = (kind: FoodLookPart['kind'], grams: number | null): FoodLookPart => ({
  kind,
  grams,
  servedIn: 'plate',
})

describe('kindShares', () => {
  it('shares the plate by weight, in the same order whatever order the parts came in', () => {
    const shares = kindShares([part('vegetables', 100), part('protein', 100), part('carbs', 200)])
    expect(shares.map(({ kind, share }) => [kind, share])).toEqual([
      ['carbs', 0.5],
      ['protein', 0.25],
      ['vegetables', 0.25],
    ])
  })

  it('adds up parts of the same kind, and leaves water, tea and soup out', () => {
    expect(kindShares([part('carbs', 50), part('carbs', 50), part('plain', 900)])).toEqual([
      { kind: 'carbs', share: 1 },
    ])
    expect(kindShares([part('plain', 200)])).toEqual([])
    expect(kindShares([])).toEqual([])
  })

  it('counts parts as equal when one of them was not weighed', () => {
    const shares = kindShares([part('carbs', 300), part('fruit', null)])
    expect(shares.map(({ share }) => share)).toEqual([0.5, 0.5])
  })

  it('keeps a tiny part big enough to see, with the whole still adding up', () => {
    const shares = kindShares([part('carbs', 500), part('vegetables', 5)])
    expect(shares[1]?.share).toBeGreaterThan(0.08)
    expect(shares.reduce((sum, { share }) => sum + share, 0)).toBeCloseTo(1)
  })
})

it('names the kinds for a screen reader', () => {
  expect(describeKinds([part('fruit', 10), part('dairy', 20)])).toBe('Fruit; Milk, cheese, yoghurt')
})
