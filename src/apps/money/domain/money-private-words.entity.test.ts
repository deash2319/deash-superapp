import { describe, expect, it } from 'vitest'
import { withoutNames } from './money-private-words.entity'

describe('withoutNames', () => {
  const names = [
    'Mei Ling',
    'Jo Tan',
    'Sam (work)',
    '陳大文',
    'Zoe',
    'Li Wei Ong',
    'Rafael de la Cruz',
  ]

  it.each([
    ['Dinner with Mei Ling', 'Dinner with someone'],
    ["MEI's birthday cake", "someone's birthday cake"],
    ['Jo and Sam: karaoke', 'someone and someone: karaoke'],
    ['Supper Li Wei', 'Supper someone'],
    ['Dinner with Zoë', 'Dinner with someone'],
    ['Mei2 cake', 'someone2 cake'],
    ['陳大文生日', 'someone生日'],
    ['大文 lunch', 'someone lunch'],
    ['Jollibee at Meiji', 'Jollibee at Meiji'],
    ['Café de la Paix', 'Café de la Paix'],
  ])('takes the people out of %s', (description, expected) => {
    expect(withoutNames(description, names)).toBe(expected)
  })

  it('leaves a description alone when nobody is known', () => {
    expect(withoutNames('Ramen', [])).toBe('Ramen')
    expect(withoutNames('Ramen', [' ', '(!)'])).toBe('Ramen')
  })
})
