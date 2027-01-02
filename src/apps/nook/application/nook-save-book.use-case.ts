import { z } from 'zod'
import type { Result } from '@/lib/result'
import type { NookError } from '../domain/nook.constants'
import { SHELVES, type Shelf } from '../domain/nook.constants'
import {
  bookDraftSchema,
  dateKeySchema,
  fitPage,
  isSameBook,
  NO_COVER,
  onShelf,
  type Book,
  type Cover,
} from '../domain/nook-book.entity'
import { findOwn } from './nook-find-own'
import type { NookRepositories } from './nook-repositories.repository'
import type { Clock, NewId } from './nook.ports'

/** Covers are shrunk on the phone to about 480 px, so anything near this is not one. */
export const MAX_COVER_BASE64_LENGTH = 400_000

const hex = z.string().regex(/^#[0-9a-f]{6}$/)
const colours = { colour: hex, ink: hex }

/** A cover to keep: a picture of ours, one Google shows, or none (a plain cover). */
const coverInputSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('photo'),
    photo: z.object({
      mimeType: z.literal('image/jpeg'),
      base64: z.string().min(1).max(MAX_COVER_BASE64_LENGTH),
    }),
    ...colours,
  }),
  z.object({
    kind: z.literal('link'),
    url: z
      .string()
      .max(500)
      .regex(/^https:\/\/books\.google\.com\/\S+$/),
    ...colours,
  }),
  z.object({ kind: z.literal('plain') }),
])

export type CoverInput = z.input<typeof coverInputSchema>

export const saveBookSchema = z.object({
  /** Null adds a book; an id changes that one. */
  id: z.uuid().nullable(),
  draft: bookDraftSchema,
  /** Left out, the book keeps the cover it has. */
  cover: coverInputSchema.optional(),
  /** Where a new book goes. Finishing asks for a day and a rating, so that comes after. */
  shelf: z.enum(SHELVES).exclude(['finished']).default('want'),
  today: dateKeySchema,
})

export type SaveBookInput = z.input<typeof saveBookSchema>

type SaveBookDeps = Pick<NookRepositories, 'books' | 'covers'> & {
  newId: NewId
  now: Clock
  personId: string
}

/**
 * Adds a book to the signed-in person's library, or corrects one of theirs. A new cover's picture
 * is written first, so a book never points at a file that is not there.
 */
export const saveBook =
  ({ books, covers, newId, now, personId }: SaveBookDeps) =>
  async (input: SaveBookInput): Promise<Result<Book, NookError>> => {
    const parsed = saveBookSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { id, draft, cover, shelf, today } = parsed.data

    const keepCover = async (): Promise<Cover> => {
      if (!cover || cover.kind === 'plain') return NO_COVER
      const { colour, ink } = cover
      if (cover.kind === 'link') return { path: null, url: cover.url, colour, ink }
      // A picture is written once, so a changed cover gets a new file.
      const path = `${today.slice(0, 4)}/${newId()}.jpg`
      await covers.save(path, cover.photo)
      return { path, url: null, colour, ink }
    }

    if (id !== null) {
      const found = await findOwn(books, id, personId)
      if (!found.ok) return found
      const changed = {
        ...found.value,
        ...draft,
        cover: cover ? await keepCover() : found.value.cover,
      }
      // A shorter edition than the page someone is on puts them at its end.
      const book = { ...changed, page: fitPage(changed, changed.page) }
      await books.save(book)
      return { ok: true, value: book }
    }

    const owned = (await books.list()).filter((book) => book.ownerId === personId)
    if (owned.some((book) => isSameBook(book, draft))) return { ok: false, error: 'already-yours' }
    const added: Book = {
      ...draft,
      id: newId(),
      ownerId: personId,
      shelf: 'want',
      page: 0,
      chapter: 0,
      startedOn: null,
      finishedOn: null,
      cover: await keepCover(),
      addedAt: now().toISOString(),
    }
    const book = onShelf(added, shelf satisfies Exclude<Shelf, 'finished'>, today)
    await books.save(book)
    return { ok: true, value: book }
  }
