import type { Result } from '@/lib/result'
import type { FoundBook, FoundCover } from '../domain/nook-lookup.entity'

/** Makes the id for a new row, so a row has its id before it is saved anywhere. */
export type NewId = () => string

/** The time now, passed in so tests can hold it still. */
export type Clock = () => Date

/** A book as one catalogue knows it. */
export type CatalogueBook = { title: string; author: string | null; key: string | null }

/**
 * Book catalogues on the internet. The real one asks Open Library and Google Books on the server;
 * tests pass a fake. A catalogue being down is expected, so it is a Result and not a throw.
 */
export type BookCatalogue = {
  search: (words: string) => Promise<Result<FoundBook[], 'failed'>>
  covers: (book: CatalogueBook) => Promise<Result<FoundCover[], 'failed'>>
}
