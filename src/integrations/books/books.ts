import 'server-only'
import type { Result } from '@/lib/result'
import type { CatalogueCover, CatalogueResult } from './books.types'
import { googleCovers, searchGoogleBooks } from './google-books'
import { openLibraryCovers, searchOpenLibrary } from './open-library'

export type { CatalogueCover, CatalogueResult } from './books.types'
export { fetchCoverPicture, isCoverAddress, type Picture } from './books-fetch'

/** Below this many, Google is asked too. */
const ENOUGH = 5

const googleKey = () => process.env.GOOGLE_BOOKS_API_KEY || null

/** Null when a catalogue could not be read, so the other one can still answer. */
const attempt = async <T>(read: () => Promise<T[]>): Promise<T[] | null> => {
  try {
    return await read()
  } catch (error) {
    console.error('book lookup failed', error instanceof Error ? error.message : error)
    return null
  }
}

/** Open Library's answer, with Google's after it when that is thin and a key is set. */
const withGoogle = async <T>(
  first: () => Promise<T[]>,
  second: (key: string) => Promise<T[]>,
): Promise<Result<T[], 'failed'>> => {
  const found = await attempt(first)
  const key = googleKey()
  const more = key && (found?.length ?? 0) < ENOUGH ? await attempt(() => second(key)) : null
  if (!found && !more) return { ok: false, error: 'failed' }
  return { ok: true, value: [...(found ?? []), ...(more ?? [])] }
}

/** Searches the catalogues by title or author. */
export const searchCatalogues = (words: string): Promise<Result<CatalogueResult[], 'failed'>> =>
  withGoogle(
    () => searchOpenLibrary(words),
    (key) => searchGoogleBooks(words, key),
  )

/** Covers of one book. Without Open Library's key it is looked up by title and author first. */
export const findCatalogueCovers = (book: {
  title: string
  author: string | null
  key: string | null
}): Promise<Result<CatalogueCover[], 'failed'>> =>
  withGoogle(
    async () => {
      const words = [book.title, book.author].filter(Boolean).join(' ')
      const key = book.key ?? (await searchOpenLibrary(words))[0]?.key
      return key ? openLibraryCovers(key) : []
    },
    (googleApiKey) => googleCovers(book, googleApiKey),
  )
