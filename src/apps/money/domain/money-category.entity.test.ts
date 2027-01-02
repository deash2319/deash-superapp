import { describe, expect, it } from 'vitest'
import { testCategory } from './money-category.fixture'
import {
  bigOf,
  categoriesFor,
  groupCategories,
  isNameTaken,
  isSharedCategory,
} from './money-category.entity'

const category = (id: string, ownerId: string | null, position = 0) =>
  testCategory({ id, ownerId, position })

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

describe('two levels', () => {
  const food = testCategory({ id: 'food', position: 1 })
  const home = testCategory({ id: 'home', position: 0 })
  const ramen = testCategory({ id: 'ramen', parentId: 'food', position: 1 })
  const cafe = testCategory({ id: 'cafe', parentId: 'food', position: 0 })
  const lost = testCategory({ id: 'lost', parentId: 'deleted', position: 2 })
  const all = [ramen, lost, food, cafe, home]

  it('groups small ones in their big one, and never loses one', () => {
    expect(groupCategories(all)).toEqual([
      { big: home, small: [] },
      { big: food, small: [cafe, ramen] },
      { big: lost, small: [] },
    ])
    expect(categoriesFor(all, 'us')).toEqual([home, food, cafe, ramen, lost])
  })

  it('finds the big one that a bill counts toward', () => {
    expect(bigOf(all, 'ramen')).toBe(food)
    expect(bigOf(all, 'food')).toBe(food)
    expect(bigOf(all, 'lost')).toBe(lost)
    expect(bigOf(all, 'gone')).toBeNull()
    expect(bigOf(all, null)).toBeNull()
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
