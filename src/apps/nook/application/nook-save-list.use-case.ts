import { z } from 'zod'
import type { Result } from '@/lib/result'
import type { NookError } from '../domain/nook.constants'
import {
  bookListsSchema,
  listDraftSchema,
  type BookList,
  type BookListsInput,
} from '../domain/nook-list.entity'
import { findOwn } from './nook-find-own'
import type { NookRepositories } from './nook-repositories.repository'
import type { NewId } from './nook.ports'

export const saveListSchema = z.object({ id: z.uuid().nullable(), draft: listDraftSchema })

export type SaveListInput = z.input<typeof saveListSchema>

type ListDeps = Pick<NookRepositories, 'books' | 'lists' | 'listBooks'> & {
  newId: NewId
  personId: string
}

/** Makes a list, or changes its name and colour. */
export const saveList =
  ({ lists, newId, personId }: Pick<ListDeps, 'lists' | 'newId' | 'personId'>) =>
  async (input: SaveListInput): Promise<Result<BookList, NookError>> => {
    const parsed = saveListSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { id, draft } = parsed.data
    if (id !== null) {
      const found = await findOwn(lists, id, personId)
      if (!found.ok) return found
    }
    const list: BookList = { ...draft, id: id ?? newId(), ownerId: personId }
    await lists.save(list)
    return { ok: true, value: list }
  }

/** Puts a book on exactly these lists: on the new ones, off the rest. */
export const setBookLists =
  ({ books, lists, listBooks, newId, personId }: ListDeps) =>
  async (input: BookListsInput): Promise<Result<void, NookError>> => {
    const parsed = bookListsSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { bookId } = parsed.data
    const wanted = new Set(parsed.data.listIds)
    const book = await findOwn(books, bookId, personId)
    if (!book.ok) return book
    const own = new Set(
      (await lists.list()).filter((list) => list.ownerId === personId).map((list) => list.id),
    )
    if ([...wanted].some((id) => !own.has(id))) return { ok: false, error: 'not-found' }
    const now = (await listBooks.list()).filter((entry) => entry.bookId === bookId)
    const isOn = new Set(now.map((entry) => entry.listId))
    for (const entry of now) if (!wanted.has(entry.listId)) await listBooks.softDelete(entry.id)
    for (const listId of wanted) {
      if (!isOn.has(listId)) {
        await listBooks.save({ id: newId(), ownerId: personId, listId, bookId })
      }
    }
    return { ok: true, value: undefined }
  }
