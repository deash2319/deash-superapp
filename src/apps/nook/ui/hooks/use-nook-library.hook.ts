import { useMemo } from 'react'
import type { Book } from '../../domain/nook-book.entity'
import { toDateKey } from '../../domain/nook-day.entity'
import { onThisShelf } from '../../domain/nook-library.entity'
import { streakOn } from '../../domain/nook-streak.entity'
import { useToday } from '@/lib/ui/use-today.hook'
import { useNookStore } from './use-nook-store.hook'

/** Today as the phone sees it, moving on at midnight. */
export const useNookToday = () => toDateKey(useToday())

/** One person's side of everything; yours when no one is named. */
export const useNookLibrary = (ownerId?: string) => {
  const { data } = useNookStore()
  const today = useNookToday()
  const owner = ownerId ?? data.personId
  return useMemo(() => {
    const own = <T extends { ownerId: string }>(rows: readonly T[]) =>
      rows.filter((row) => row.ownerId === owner)
    const books = own(data.books)
    const byId = new Map(books.map((book) => [book.id, book]))
    const days = own(data.readingDays).map((day) => day.readOn)
    return {
      isYours: owner === data.personId,
      today,
      books,
      reviews: own(data.reviews),
      notes: own(data.notes),
      lists: own(data.lists).map((list) => ({
        ...list,
        books: data.listBooks.flatMap((entry): Book[] => {
          const book = entry.listId === list.id ? byId.get(entry.bookId) : undefined
          return book ? [book] : []
        }),
      })),
      goals: own(data.goals),
      reading: onThisShelf(books, 'reading'),
      streak: streakOn(days, today),
    }
  }, [data, owner, today])
}

export type NookLibrary = ReturnType<typeof useNookLibrary>
