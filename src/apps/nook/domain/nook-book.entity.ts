import { z } from 'zod'
import { FORMATS, SHELVES, type Format, type Shelf } from './nook.constants'
import { isDateKey, type DateKey } from './nook-day.entity'

export const PAGES_MAX = 20_000
export const CHAPTER_MAX = 1000

/**
 * A book's cover. `path` is our own copy; `url` is one Google shows and we may not copy. With
 * neither, the book gets a plain cover. The colours are read from the picture when it is picked.
 */
export type Cover = {
  path: string | null
  url: string | null
  colour: string | null
  ink: string | null
}

export const NO_COVER: Cover = { path: null, url: null, colour: null, ink: null }

/** One book in one person's library. */
export type Book = {
  id: string
  ownerId: string
  title: string
  author: string | null
  pages: number | null
  genre: string | null
  format: Format
  shelf: Shelf
  page: number
  chapter: number
  startedOn: DateKey | null
  finishedOn: DateKey | null
  tags: string[]
  cover: Cover
  /** When it was added, as an ISO time. */
  addedAt: string
  /** An address that shows the cover, filled in when books are read; never saved. */
  coverSrc?: string | null
}

/** Text someone typed: trimmed, with nothing counting as null. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .transform((value) => value || null)

const tagsSchema = z
  .array(z.string().trim().toLowerCase().min(1).max(30))
  .max(20)
  .transform((tags) => [...new Set(tags)])

/** What a person can say about a book; how far they are is kept apart (`progressSchema`). */
export const bookDraftSchema = z.object({
  title: z.string().trim().min(1).max(200),
  author: optionalText(200),
  pages: z.number().int().min(1).max(PAGES_MAX).nullable(),
  genre: optionalText(40),
  format: z.enum(FORMATS),
  tags: tagsSchema,
})

export type BookDraft = z.input<typeof bookDraftSchema>

export const dateKeySchema = z.string().refine(isDateKey)

/** Where the reader is now, as whole numbers rather than steps, so a repeated save does no harm. */
export const progressSchema = z.object({
  bookId: z.uuid(),
  page: z.number().int().min(0).max(PAGES_MAX),
  chapter: z.number().int().min(0).max(CHAPTER_MAX),
  today: dateKeySchema,
})

export type ProgressInput = z.input<typeof progressSchema>

/** A page that fits the book: never below 0 or past its end. */
export const fitPage = ({ pages }: Pick<Book, 'pages'>, page: number) =>
  Math.min(Math.max(0, page), pages ?? PAGES_MAX)

/** How much is read, 0 to 1; null when the book's length is not known. */
export const shareRead = ({ page, pages }: Pick<Book, 'page' | 'pages'>) =>
  pages === null ? null : Math.min(1, page / pages)

/** Where someone is: "Chapter 8, page 142", "Page 60", or "Not started". */
export const placeLabel = ({ chapter, page }: Pick<Book, 'chapter' | 'page'>) => {
  if (chapter === 0 && page === 0) return 'Not started'
  if (chapter === 0) return `Page ${page}`
  return page === 0 ? `Chapter ${chapter}` : `Chapter ${chapter}, page ${page}`
}

const shelfSchema = z.enum(SHELVES)

/** Finishing asks for a day and a rating, so it has its own step. */
export const moveSchema = z.object({
  bookId: z.uuid(),
  shelf: shelfSchema.exclude(['finished']),
  today: dateKeySchema,
})

export type MoveInput = z.input<typeof moveSchema>

/**
 * The book on another shelf. Going back to a finished book starts it again from the beginning;
 * picking up one that was stopped carries on from where it was left.
 */
export const onShelf = (book: Book, shelf: Exclude<Shelf, 'finished'>, today: DateKey): Book => {
  const isAgain = book.shelf === 'finished'
  const begunOn = isAgain ? null : book.startedOn
  const startedOn: Record<typeof shelf, DateKey | null> = {
    reading: begunOn ?? today,
    want: null,
    stopped: begunOn,
  }
  return {
    ...book,
    page: isAgain ? 0 : book.page,
    chapter: isAgain ? 0 : book.chapter,
    shelf,
    startedOn: startedOn[shelf],
    finishedOn: null,
  }
}

/** The book with a new place in it; reading it moves it to Reading now. */
export const readTo = (
  book: Book,
  { page, chapter, today }: Omit<ProgressInput, 'bookId'>,
): Book => ({
  ...(book.shelf === 'reading' ? book : onShelf(book, 'reading', today)),
  page,
  chapter,
})

const plain = (text: string) =>
  text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

/** Whether two entries are the same book, going by title and author. */
export const isSameBook = (
  one: Pick<Book, 'title' | 'author'>,
  two: Pick<Book, 'title' | 'author'>,
) => plain(one.title) === plain(two.title) && plain(one.author ?? '') === plain(two.author ?? '')

/** Whether a book's title, author, genre or tags hold every word searched for. */
export const matchesSearch = (book: Book, search: string) => {
  const words = plain(search).split(' ').filter(Boolean)
  const text = plain([book.title, book.author, book.genre, ...book.tags].join(' '))
  return words.every((word) => text.includes(word))
}
