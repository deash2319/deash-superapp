import { expect, it } from 'vitest'
import { bookDraftSchema } from '../domain/nook-book.entity'
import { toDateKey } from '../domain/nook-day.entity'
import { streakOn } from '../domain/nook-streak.entity'
import { createNookMocks, MOCK_OTHER_ID, MOCK_PERSON_ID } from './nook.mocks'

const now = new Date('2027-06-15T04:00:00Z')
const { books, notes, listBooks, lists, reviews, readingDays } = createNookMocks(now)

it('has two libraries with every shelf and a streak in them', () => {
  const mine = books.filter((book) => book.ownerId === MOCK_PERSON_ID)
  expect(new Set(mine.map((book) => book.shelf)).size).toBe(4)
  expect(books.some((book) => book.ownerId === MOCK_OTHER_ID)).toBe(true)
  const days = readingDays.filter((day) => day.ownerId === MOCK_PERSON_ID).map((day) => day.readOn)
  expect(streakOn(days, toDateKey(now))).toBe(6)
})

it('holds only books the app would accept, and points only at what is there', () => {
  for (const book of books) expect(bookDraftSchema.safeParse(book).success).toBe(true)
  const ids = new Set(books.map((book) => book.id))
  const listIds = new Set(lists.map((list) => list.id))
  for (const row of [...notes, ...reviews, ...listBooks]) expect(ids.has(row.bookId)).toBe(true)
  for (const row of listBooks) expect(listIds.has(row.listId)).toBe(true)
})
