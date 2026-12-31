import { describe, expect, it } from 'vitest'
import {
  foodPartsSchema,
  partsForName,
  withRememberedKinds,
  type FoodPart,
} from './macros-food-part.entity'

const part = (name: string, change: Partial<FoodPart> = {}): FoodPart => ({
  name,
  kind: 'carbs',
  servedIn: 'plate',
  grams: 100,
  calories: 130,
  ...change,
})

const logged = (name: string, day: number, parts?: FoodPart[] | null) => ({
  name,
  eatenAt: new Date(2026, 11, day),
  parts,
})

describe('foodPartsSchema', () => {
  it('takes parts nobody measured, and refuses a kind it does not know', () => {
    expect(foodPartsSchema.safeParse([part('Rice', { grams: null, calories: null })]).success).toBe(
      true,
    )
    expect(foodPartsSchema.safeParse([{ ...part('Rice'), kind: 'grain' }]).success).toBe(false)
    expect(foodPartsSchema.safeParse(Array.from({ length: 13 }, () => part('Rice'))).success).toBe(
      false,
    )
  })
})

describe('partsForName', () => {
  it('finds the newest food of that name that has parts, whatever the case', () => {
    const entries = [
      logged('Chicken rice', 3, [part('Old rice')]),
      logged('chicken rice ', 5, [part('Rice')]),
      logged('Chicken rice', 9, null),
      logged('Laksa', 10, [part('Noodles')]),
    ]
    expect(partsForName(entries, 'CHICKEN RICE')?.map(({ name }) => name)).toEqual(['Rice'])
  })

  it('is null for a food never logged, or logged only without parts', () => {
    expect(partsForName([logged('Laksa', 1), logged('Laksa', 2, [])], 'Laksa')).toBeNull()
    expect(partsForName([], 'Laksa')).toBeNull()
  })
})

describe('withRememberedKinds', () => {
  it('keeps the new weight and takes the kind chosen last time', () => {
    const [kaya, egg] = withRememberedKinds(
      [part('Kaya', { grams: 25 }), part('Egg', { kind: 'protein' })],
      [part('kaya', { kind: 'sweets', servedIn: 'bowl', grams: 80 })],
    )
    expect(kaya).toMatchObject({ kind: 'sweets', servedIn: 'bowl', grams: 25 })
    expect(egg?.kind).toBe('protein')
  })

  it('changes nothing with no earlier food', () => {
    expect(withRememberedKinds([part('Kaya')], null)).toEqual([part('Kaya')])
  })
})
