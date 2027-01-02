import { describe, expect, it } from 'vitest'
import { rememberedCategory, ruleWords } from './money-shared-rule.entity'

describe('ruleWords', () => {
  it.each([
    ['NTUC  Weekly', 'ntuc weekly'],
    ['Grab* A-6 (home)', 'grab a home'],
    ['Café 12 Jan', 'café jan'],
    ['一蘭ラーメン', '一蘭ラーメン'],
    ['$12.50', ''],
  ])('keeps the words of %s', (description, words) => {
    expect(ruleWords(description)).toBe(words)
  })
})

describe('rememberedCategory', () => {
  const rules = [
    { match: 'ntuc', categoryId: 'groceries' },
    { match: 'ntuc food court', categoryId: 'hawker' },
    { match: 'dinner', categoryId: 'restaurant' },
    { match: '', categoryId: 'nothing' },
  ]

  it.each([
    ['NTUC', 'groceries'],
    ['ntuc weekly', 'groceries'],
    ['NTUC Food Court #02', 'hawker'],
    ['Ntuccc', null],
    ['Ramen dinner', null],
    ['42', null],
  ])('finds what was taught for %s', (description, categoryId) => {
    expect(rememberedCategory(rules, description)).toBe(categoryId)
  })
})
