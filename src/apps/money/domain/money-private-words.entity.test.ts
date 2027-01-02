import { describe, expect, it } from 'vitest'
import { withoutNames } from './money-private-words.entity'

describe('withoutNames', () => {
  const names = ['Mei Ling', 'Jo', 'Sam (work)', '陳']

  it.each([
    ['Dinner with Mei Ling', 'Dinner with someone'],
    ["MEI's birthday cake", "someone's birthday cake"],
    ['Jo and Sam: karaoke', 'someone and someone: karaoke'],
    ['Lunch 陳', 'Lunch someone'],
    ['Jollibee at Meiji', 'Jollibee at Meiji'],
  ])('takes the people out of %s', (description, expected) => {
    expect(withoutNames(description, names)).toBe(expected)
  })

  it('leaves a description alone when nobody is known', () => {
    expect(withoutNames('Ramen', [])).toBe('Ramen')
    expect(withoutNames('Ramen', [' '])).toBe('Ramen')
  })
})
