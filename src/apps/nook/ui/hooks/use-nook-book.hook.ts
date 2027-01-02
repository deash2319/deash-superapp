import { inBookOrder, quotesIn } from '../../domain/nook-note.entity'
import { useNookPartner } from './use-nook-people.hook'
import { useNookStore } from './use-nook-store.hook'

/** One book with everything written about it, and whose it is; null when it is not there. */
export const useNookBook = (bookId: string) => {
  const { data } = useNookStore()
  const partner = useNookPartner()
  const book = data.books.find((each) => each.id === bookId)
  if (!book) return null
  const notes = inBookOrder(data.notes.filter((note) => note.bookId === bookId))
  return {
    book,
    notes,
    quote: quotesIn(notes)[0] ?? null,
    review: data.reviews.find((review) => review.bookId === bookId) ?? null,
    isYours: book.ownerId === data.personId,
    partnerName: partner?.name ?? null,
  }
}
