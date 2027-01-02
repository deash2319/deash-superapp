import { z } from 'zod'
import type { Result } from '@/lib/result'
import type { NookError } from '../domain/nook.constants'
import {
  coversToOffer,
  withoutRepeats,
  type FoundBook,
  type FoundCover,
} from '../domain/nook-lookup.entity'
import type { BookCatalogue } from './nook.ports'

const wordsSchema = z.string().trim().min(2).max(200)

export const catalogueBookSchema = z.object({
  title: z.string().trim().min(1).max(200),
  author: z.string().trim().max(200).nullable(),
  key: z.string().max(100).nullable(),
})

/** Finds books by title or author, each once. */
export const searchBooks =
  ({ search }: Pick<BookCatalogue, 'search'>) =>
  async (words: string): Promise<Result<FoundBook[], NookError>> => {
    const parsed = wordsSchema.safeParse(words)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const found = await search(parsed.data)
    if (!found.ok) return { ok: false, error: 'lookup-failed' }
    return { ok: true, value: withoutRepeats(found.value) }
  }

/** Up to five covers of a book to choose from. None is an answer too: people can add their own. */
export const findCovers =
  ({ covers }: Pick<BookCatalogue, 'covers'>) =>
  async (book: z.input<typeof catalogueBookSchema>): Promise<Result<FoundCover[], NookError>> => {
    const parsed = catalogueBookSchema.safeParse(book)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const found = await covers(parsed.data)
    if (!found.ok) return { ok: false, error: 'lookup-failed' }
    return { ok: true, value: coversToOffer(found.value) }
  }
