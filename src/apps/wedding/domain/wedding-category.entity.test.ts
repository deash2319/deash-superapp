import { describe, expect, it } from 'vitest'
import {
  categoryIdsOf,
  categoryNameSchema,
  sameCategoryName,
  sortCategories,
  type Category,
} from './wedding-category.entity'

const categories: Category[] = [
  { id: 'b', name: 'saico', kind: 'circle', position: 1 },
  { id: 'a', name: 'Church friends', kind: 'circle', position: 0 },
  { id: 'c', name: 'Best man', kind: 'role', position: 1 },
]

describe('categories', () => {
  it('checks a name', () => {
    expect(categoryNameSchema.parse('  SAICO ')).toBe('SAICO')
    expect(categoryNameSchema.safeParse(' ').success).toBe(false)
    expect(categoryNameSchema.safeParse('x'.repeat(61)).success).toBe(false)
  })

  it('treats names the same whatever the case and spaces', () => {
    expect(sameCategoryName(' SAICO', 'saico ')).toBe(true)
    expect(sameCategoryName('SAICO', 'S24')).toBe(false)
  })

  it('sorts by position, then by name', () => {
    expect(sortCategories(categories).map((category) => category.id)).toEqual(['a', 'c', 'b'])
  })

  it("lists a person's categories in that order", () => {
    const links = [
      { id: 'l1', guestId: 'g1', categoryId: 'b' },
      { id: 'l2', guestId: 'g1', categoryId: 'a' },
      { id: 'l3', guestId: 'g2', categoryId: 'c' },
    ]
    expect(categoryIdsOf('g1', links, categories)).toEqual(['a', 'b'])
    expect(categoryIdsOf('g3', links, categories)).toEqual([])
  })
})
