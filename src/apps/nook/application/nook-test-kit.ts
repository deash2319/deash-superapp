import { createMemoryPhotoBucket } from '@/lib/photo/photo-bucket.memory-repository'
import { ME } from '../domain/nook-samples'
import type { Book } from '../domain/nook-book.entity'
import type { Goal } from '../domain/nook-goal.entity'
import type { BookList, ListBook } from '../domain/nook-list.entity'
import type { Note } from '../domain/nook-note.entity'
import type { Review } from '../domain/nook-review.entity'
import { createMemoryReadingDayRepository } from './nook-reading-day.memory-repository'
import { createMemoryRowRepository } from './nook-row.memory-repository'

type Seed = {
  books?: Book[]
  reviews?: Review[]
  notes?: Note[]
  lists?: BookList[]
  listBooks?: ListBook[]
  goals?: Goal[]
}

/** What the use-case tests run on: memory repositories, a still clock, and ids counting up. */
export const createNookKit = (seed: Seed = {}) => {
  let made = 0
  return {
    books: createMemoryRowRepository(seed.books),
    reviews: createMemoryRowRepository(seed.reviews),
    notes: createMemoryRowRepository(seed.notes),
    lists: createMemoryRowRepository(seed.lists),
    listBooks: createMemoryRowRepository(seed.listBooks),
    goals: createMemoryRowRepository(seed.goals),
    readingDays: createMemoryReadingDayRepository(ME),
    covers: createMemoryPhotoBucket(),
    personId: ME,
    now: () => new Date('2027-01-02T04:00:00.000Z'),
    newId: () => {
      made += 1
      return `99999999-9999-4999-8999-${String(made).padStart(12, '0')}`
    },
  }
}

export const newId = (at: number) => `99999999-9999-4999-8999-${String(at).padStart(12, '0')}`
