import { expect, it } from 'vitest'
import { goalSchema } from './nook-goal.entity'

it('is at least one whole book in a real year', () => {
  expect(goalSchema.safeParse({ year: 2027, books: 15 }).success).toBe(true)
  for (const wrong of [{ books: 0 }, { books: 1.5 }, { year: 27 }]) {
    expect(goalSchema.safeParse({ year: 2027, books: 15, ...wrong }).success).toBe(false)
  }
})
