import { describe, expect, it } from 'vitest'
import type { Review } from './nook-review.entity'
import { aBook, id, ME } from './nook-samples'
import { statsFor } from './nook-stats.entity'

const done = (at: number, finishedOn: string, changes = {}) =>
  aBook({ id: id(at), shelf: 'finished', finishedOn, genre: 'Romance', ...changes })

const books = [
  done(1, '2027-02-08', { pages: 240, genre: 'Mystery' }),
  done(2, '2027-01-20', { pages: 346 }),
  done(3, '2027-01-01', { pages: null }),
  done(4, '2026-12-31', { pages: 100 }),
  aBook({ id: id(5), shelf: 'reading' }),
]
const review = (at: number, halfStars: number | null): Review => ({
  id: id(at + 10),
  ownerId: ME,
  bookId: id(at),
  halfStars,
  line: null,
  isHidden: false,
})

describe('statsFor', () => {
  it('counts a year’s finished books, oldest first', () => {
    const stats = statsFor(books, [review(1, 9), review(2, 7), review(3, null), review(4, 1)], 2027)
    expect(stats.finished.map((book) => book.id)).toEqual([id(3), id(2), id(1)])
    expect(stats.pages).toBe(586)
    expect(stats.averageStars).toBe(4)
    expect(stats.months.map(({ month, books: read }) => [month, read.length])).toEqual([
      [0, 2],
      [1, 1],
    ])
    expect(stats.genres).toEqual([
      { genre: 'Romance', books: 2 },
      { genre: 'Mystery', books: 1 },
    ])
  })

  it('takes every year together, without months', () => {
    const stats = statsFor(books, [], null)
    expect(stats.finished).toHaveLength(4)
    expect(stats.months).toEqual([])
    expect(stats.averageStars).toBeNull()
  })
})
