import { z } from 'zod'
import { LIST_COLOURS, type ListColour } from './nook.constants'

/** A list someone made, such as "Holiday reads". */
export type BookList = { id: string; ownerId: string; name: string; colour: ListColour }

/** One book on one list. */
export type ListBook = { id: string; ownerId: string; listId: string; bookId: string }

export const listDraftSchema = z.object({
  name: z.string().trim().min(1).max(60),
  colour: z.enum(LIST_COLOURS),
})

export type ListDraft = z.input<typeof listDraftSchema>

export const bookListsSchema = z.object({
  bookId: z.uuid(),
  listIds: z.array(z.uuid()).max(100),
})

export type BookListsInput = z.input<typeof bookListsSchema>
