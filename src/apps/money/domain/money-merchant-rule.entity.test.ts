import { describe, expect, it } from 'vitest'
import {
  categoryByRules,
  merchantKey,
  normaliseDescription,
  type MerchantRule,
} from './money-merchant-rule.entity'

const rule = (match: string, categoryId: string): MerchantRule => ({
  id: match,
  ownerId: 'me',
  match,
  categoryId,
})

describe('normaliseDescription', () => {
  it('keeps lower-case words and drops digits, symbols and place noise', () => {
    expect(normaliseDescription('GRAB* A-6XYZ123 SINGAPORE SG')).toBe('grab xyz')
    expect(normaliseDescription('Spotify P1A2B3 Stockholm')).toBe('spotify stockholm')
  })
})

describe('merchantKey', () => {
  it('remembers the first two meaningful words', () => {
    expect(merchantKey('FAIRPRICE FINEST BT TIMAH')).toBe('fairprice finest')
    expect(merchantKey('GRAB* 1234 SINGAPORE SG')).toBe('grab')
  })
})

describe('categoryByRules', () => {
  const rules = [rule('grab', 'transport'), rule('grab food', 'food'), rule('spotify', 'subs')]

  it('uses the longest rule that matches whole words', () => {
    expect(categoryByRules(rules, 'GRAB* RIDE 1234')).toBe('transport')
    expect(categoryByRules(rules, 'GRAB FOOD 8812')).toBe('food')
    expect(categoryByRules(rules, 'Spotify P1A2B3')).toBe('subs')
  })

  it('does not match part of a word, and gives null when nothing fits', () => {
    expect(categoryByRules(rules, 'GRABBAG STORE')).toBeNull()
    expect(categoryByRules([], 'GRAB')).toBeNull()
  })
})
