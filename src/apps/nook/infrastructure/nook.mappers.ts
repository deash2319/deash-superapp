/**
 * Mappers turn a database row (snake_case) into the shapes the app uses, and back. Rows are
 * checked with zod on the way in, so a changed column shows up as a clear error.
 */
import { z } from 'zod'
import { FORMATS, LIST_COLOURS, NOTE_ABOUTS, SHELVES } from '../domain/nook.constants'
import type { Book } from '../domain/nook-book.entity'
import type { Goal } from '../domain/nook-goal.entity'
import type { BookList, ListBook } from '../domain/nook-list.entity'
import type { Note } from '../domain/nook-note.entity'
import type { Review } from '../domain/nook-review.entity'

/** How one kind of row is read from and written to its table. The repository adds the household. */
export type RowMapper<T> = {
  table: string
  columns: string
  toRow: (row: unknown) => T
  fromRow: (row: T) => Record<string, unknown>
}

const bookSchema = z.object({
  id: z.string(),
  owner_id: z.string(),
  title: z.string(),
  author: z.string().nullable(),
  pages: z.number().nullable(),
  genre: z.string().nullable(),
  format: z.enum(FORMATS),
  shelf: z.enum(SHELVES),
  page: z.number(),
  chapter: z.number(),
  started_on: z.string().nullable(),
  finished_on: z.string().nullable(),
  tags: z.array(z.string()),
  cover_path: z.string().nullable(),
  cover_url: z.string().nullable(),
  cover_colour: z.string().nullable(),
  cover_ink: z.string().nullable(),
  created_at: z.string(),
})

export const BOOK_ROWS: RowMapper<Book> = {
  table: 'books',
  columns: Object.keys(bookSchema.shape).join(', '),
  toRow: (raw) => {
    const row = bookSchema.parse(raw)
    return {
      id: row.id,
      ownerId: row.owner_id,
      title: row.title,
      author: row.author,
      pages: row.pages,
      genre: row.genre,
      format: row.format,
      shelf: row.shelf,
      page: row.page,
      chapter: row.chapter,
      startedOn: row.started_on,
      finishedOn: row.finished_on,
      tags: row.tags,
      cover: {
        path: row.cover_path,
        url: row.cover_url,
        colour: row.cover_colour,
        ink: row.cover_ink,
      },
      addedAt: row.created_at,
    }
  },
  fromRow: (book) => ({
    id: book.id,
    owner_id: book.ownerId,
    title: book.title,
    author: book.author,
    pages: book.pages,
    genre: book.genre,
    format: book.format,
    shelf: book.shelf,
    page: book.page,
    chapter: book.chapter,
    started_on: book.startedOn,
    finished_on: book.finishedOn,
    tags: book.tags,
    cover_path: book.cover.path,
    cover_url: book.cover.url,
    cover_colour: book.cover.colour,
    cover_ink: book.cover.ink,
    created_at: book.addedAt,
  }),
}

const reviewSchema = z.object({
  id: z.string(),
  owner_id: z.string(),
  book_id: z.string(),
  half_stars: z.number().nullable(),
  line: z.string().nullable(),
  is_hidden: z.boolean(),
})

export const REVIEW_ROWS: RowMapper<Review> = {
  table: 'reviews',
  columns: Object.keys(reviewSchema.shape).join(', '),
  toRow: (raw) => {
    const row = reviewSchema.parse(raw)
    return {
      id: row.id,
      ownerId: row.owner_id,
      bookId: row.book_id,
      halfStars: row.half_stars,
      line: row.line,
      isHidden: row.is_hidden,
    }
  },
  fromRow: (review) => ({
    id: review.id,
    owner_id: review.ownerId,
    book_id: review.bookId,
    half_stars: review.halfStars,
    line: review.line,
    is_hidden: review.isHidden,
  }),
}

const noteSchema = z.object({
  id: z.string(),
  owner_id: z.string(),
  book_id: z.string(),
  about: z.enum(NOTE_ABOUTS),
  chapter: z.number().nullable(),
  page: z.number().nullable(),
  quote: z.string().nullable(),
  body: z.string().nullable(),
  is_hidden: z.boolean(),
  created_at: z.string(),
})

export const NOTE_ROWS: RowMapper<Note> = {
  table: 'notes',
  columns: Object.keys(noteSchema.shape).join(', '),
  toRow: (raw) => {
    const row = noteSchema.parse(raw)
    return {
      id: row.id,
      ownerId: row.owner_id,
      bookId: row.book_id,
      about: row.about,
      chapter: row.chapter,
      page: row.page,
      quote: row.quote,
      body: row.body,
      isHidden: row.is_hidden,
      writtenAt: row.created_at,
    }
  },
  fromRow: (note) => ({
    id: note.id,
    owner_id: note.ownerId,
    book_id: note.bookId,
    about: note.about,
    chapter: note.chapter,
    page: note.page,
    quote: note.quote,
    body: note.body,
    is_hidden: note.isHidden,
    created_at: note.writtenAt,
  }),
}

const listSchema = z.object({
  id: z.string(),
  owner_id: z.string(),
  name: z.string(),
  // A colour the app no longer has still shows its list, in the first one.
  colour: z.enum(LIST_COLOURS).catch(LIST_COLOURS[0]),
})

export const LIST_ROWS: RowMapper<BookList> = {
  table: 'lists',
  columns: Object.keys(listSchema.shape).join(', '),
  toRow: (raw) => {
    const row = listSchema.parse(raw)
    return { id: row.id, ownerId: row.owner_id, name: row.name, colour: row.colour }
  },
  fromRow: (list) => ({
    id: list.id,
    owner_id: list.ownerId,
    name: list.name,
    colour: list.colour,
  }),
}

const listBookSchema = z.object({
  id: z.string(),
  owner_id: z.string(),
  list_id: z.string(),
  book_id: z.string(),
})

export const LIST_BOOK_ROWS: RowMapper<ListBook> = {
  table: 'list_books',
  columns: Object.keys(listBookSchema.shape).join(', '),
  toRow: (raw) => {
    const row = listBookSchema.parse(raw)
    return { id: row.id, ownerId: row.owner_id, listId: row.list_id, bookId: row.book_id }
  },
  fromRow: (entry) => ({
    id: entry.id,
    owner_id: entry.ownerId,
    list_id: entry.listId,
    book_id: entry.bookId,
  }),
}

const goalRowSchema = z.object({
  id: z.string(),
  owner_id: z.string(),
  year: z.number(),
  books: z.number(),
})

export const GOAL_ROWS: RowMapper<Goal> = {
  table: 'goals',
  columns: Object.keys(goalRowSchema.shape).join(', '),
  toRow: (raw) => {
    const row = goalRowSchema.parse(raw)
    return { id: row.id, ownerId: row.owner_id, year: row.year, books: row.books }
  },
  fromRow: (goal) => ({
    id: goal.id,
    owner_id: goal.ownerId,
    year: goal.year,
    books: goal.books,
  }),
}
