import { describe, expect, it } from 'vitest'
import {
  categoriesFor,
  isNameTaken,
  isSharedCategory,
  type MoneyCategory,
} from './money-category.entity'

const category = (id: string, ownerId: string | null, position = 0): MoneyCategory => ({
  id,
  ownerId,
  name: id,
  monthlyBudgetCents: null,
  position,
  split: null,
})

const categories = [
  category('Transport', 'me', 2),
  category('Food', 'me', 1),
  category('Groceries', null, 0),
  category('Fun', 'partner', 0),
]

describe('categoriesFor', () => {
  it('gives one person their own categories in order, and Us the shared ones', () => {
    expect(categoriesFor(categories, { ownerId: 'me' }).map(({ id }) => id)).toEqual([
      'Food',
      'Transport',
    ])
    expect(categoriesFor(categories, 'us').map(({ id }) => id)).toEqual(['Groceries'])
  })
})

describe('isSharedCategory', () => {
  it('is true only without an owner', () => {
    expect(isSharedCategory(category('Groceries', null))).toBe(true)
    expect(isSharedCategory(category('Food', 'me'))).toBe(false)
  })
})

describe('isNameTaken', () => {
  it('compares names without case, only within the same scope', () => {
    expect(isNameTaken(categories, { name: ' food ', ownerId: 'me' })).toBe(true)
    expect(isNameTaken(categories, { name: 'Food', ownerId: null })).toBe(false)
    expect(isNameTaken(categories, { name: 'Food', ownerId: 'me', exceptId: 'Food' })).toBe(false)
  })
})
