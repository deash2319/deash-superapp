import { COVERS_OFFERED } from './nook.constants'
import { isSameBook } from './nook-book.entity'

/** A book found in a catalogue. */
export type FoundBook = {
  /** Open Library's id for the work, to ask for its editions; null for a book only Google has. */
  key: string | null
  title: string
  author: string | null
  pages: number | null
  genre: string | null
  year: number | null
  /** A small picture for the list of results. */
  thumbnail: string | null
}

/** One edition's cover to choose from. */
export type FoundCover = {
  /** The picture's address, at the size it is kept. */
  url: string
  /** A smaller one for the row of choices. */
  thumbnail: string
  /** What is known of that edition; picking the cover takes its page count. */
  pages: number | null
  year: number | null
  /** "Paperback", "Hardcover", when the catalogue says. */
  binding: string | null
}

/** The first of each book, in the order found: catalogues list one book several times. */
export const withoutRepeats = (books: readonly FoundBook[]) =>
  books.filter((book, at) => books.findIndex((other) => isSameBook(book, other)) === at)

/**
 * The covers to offer, best source first, each picture once. Editions often share a cover, and
 * the one that knows its page count is more use.
 */
export const coversToOffer = (covers: readonly FoundCover[], most = COVERS_OFFERED) => {
  const byUrl = new Map<string, FoundCover>()
  for (const cover of covers) {
    const kept = byUrl.get(cover.url)
    if (!kept) byUrl.set(cover.url, cover)
    else if (kept.pages === null && cover.pages !== null) byUrl.set(cover.url, cover)
  }
  return [...byUrl.values()].slice(0, most)
}
