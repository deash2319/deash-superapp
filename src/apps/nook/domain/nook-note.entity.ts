import { z } from 'zod'
import { NOTE_ABOUTS, type NoteAbout } from './nook.constants'
import { CHAPTER_MAX, PAGES_MAX } from './nook-book.entity'

/** Something written about a book, a chapter of it, or one line. */
export type Note = {
  id: string
  ownerId: string
  bookId: string
  about: NoteAbout
  chapter: number | null
  page: number | null
  /** The line itself, for a note about a line. */
  quote: string | null
  body: string | null
  /** True keeps it from the other person; the database enforces it (ADR-0032). */
  isHidden: boolean
  writtenAt: string
}

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .transform((value) => value || null)

/** A note as it is typed. What does not belong to its kind is dropped, not refused. */
export const noteDraftSchema = z
  .object({
    about: z.enum(NOTE_ABOUTS),
    chapter: z.number().int().min(1).max(CHAPTER_MAX).nullable(),
    page: z.number().int().min(1).max(PAGES_MAX).nullable(),
    quote: text(2000),
    body: text(4000),
    isHidden: z.boolean(),
  })
  .transform((note) => ({
    ...note,
    chapter: note.about === 'book' ? null : note.chapter,
    page: note.about === 'line' ? note.page : null,
    quote: note.about === 'line' ? note.quote : null,
  }))
  .refine((note) => note.quote !== null || note.body !== null, 'Write something first.')
  .refine((note) => note.about !== 'chapter' || note.chapter !== null, 'Say which chapter.')

export type NoteDraft = z.input<typeof noteDraftSchema>

/** Where a note belongs: "Whole book", "Chapter 7", "Chapter 8, page 140" or "Page 38". */
export const noteWhere = ({ about, chapter, page }: Pick<Note, 'about' | 'chapter' | 'page'>) => {
  if (about === 'book') return 'Whole book'
  const parts = [chapter && `chapter ${chapter}`, page && `page ${page}`].filter(Boolean)
  const where = parts.join(', ') || 'a line'
  return where.charAt(0).toUpperCase() + where.slice(1)
}

/** Notes in the order of the book: the whole book first, then by chapter and page. */
export const inBookOrder = (notes: readonly Note[]) => {
  const rank = (note: Note) => (note.about === 'book' ? 0 : 1)
  return [...notes].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      (a.chapter ?? 0) - (b.chapter ?? 0) ||
      (a.page ?? 0) - (b.page ?? 0) ||
      a.writtenAt.localeCompare(b.writtenAt),
  )
}

/** Notes that hold a line from the book, newest first. */
export const quotesIn = (notes: readonly Note[]) =>
  notes
    .filter((note): note is Note & { quote: string } => note.quote !== null)
    .sort((a, b) => b.writtenAt.localeCompare(a.writtenAt))
