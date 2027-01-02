import { describe, expect, it } from 'vitest'
import { filterBooks, filterCount, NO_FILTER, onThisShelf, sortBooks } from './nook-library.entity'
import type { Review } from './nook-review.entity'
import { aBook, id, ME } from './nook-samples'

const books = [
  aBook({ id: id(1), title: 'B', author: 'Ann Zed', pages: 100, addedAt: '2027-01-01T00:00:00Z' }),
  aBook({
    id: id(2),
    title: 'C',
    author: null,
    pages: null,
    format: 'kobo',
    startedOn: '2027-01-05',
    shelf: 'reading',
  }),
  aBook({
    id: id(3),
    title: 'A',
    author: 'Zoe Abe',
    pages: 500,
    genre: 'Romance',
    tags: ['cosy'],
    addedAt: '2027-01-03T00:00:00Z',
  }),
]
const reviews: Review[] = [
  { id: id(9), ownerId: ME, bookId: id(1), halfStars: 9, line: null, isHidden: false },
]
const titles = (list: typeof books) => list.map((book) => book.title).join('')

describe('sortBooks', () => {
  it.each([
    ['newest', 'CAB'],
    ['title', 'ABC'],
    ['author', 'ABC'],
    ['rating', 'BAC'],
    ['longest', 'ABC'],
  ] as const)('by %s', (sort, order) => expect(titles(sortBooks(books, sort, reviews))).toBe(order))
})

describe('filterBooks', () => {
  it('narrows by every choice made', () => {
    expect(titles(filterBooks(books, NO_FILTER, reviews))).toBe('BCA')
    expect(titles(filterBooks(books, { ...NO_FILTER, format: 'kobo' }, reviews))).toBe('C')
    expect(
      titles(filterBooks(books, { ...NO_FILTER, tag: 'cosy', genre: 'Romance' }, reviews)),
    ).toBe('A')
    expect(titles(filterBooks(books, { ...NO_FILTER, atLeast: 8 }, reviews))).toBe('B')
    expect(filterCount({ ...NO_FILTER, atLeast: 8, tag: 'cosy' })).toBe(2)
  })
})

it('takes one shelf', () => expect(titles(onThisShelf(books, 'want'))).toBe('AB'))
