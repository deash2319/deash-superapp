import { z } from 'zod'
import type { Result } from '@/lib/result'
import type { NookError } from '../domain/nook.constants'
import { noteDraftSchema, type Note } from '../domain/nook-note.entity'
import { findOwn } from './nook-find-own'
import type { NookRepositories } from './nook-repositories.repository'
import type { Clock, NewId } from './nook.ports'

export const saveNoteSchema = z.object({
  /** Null adds a note; an id changes that one. */
  id: z.uuid().nullable(),
  bookId: z.uuid(),
  draft: noteDraftSchema,
})

export type SaveNoteInput = z.input<typeof saveNoteSchema>

type SaveNoteDeps = Pick<NookRepositories, 'books' | 'notes'> & {
  newId: NewId
  now: Clock
  personId: string
}

/** Writes a note on one of the signed-in person's own books, or changes one they wrote. */
export const saveNote =
  ({ books, notes, newId, now, personId }: SaveNoteDeps) =>
  async (input: SaveNoteInput): Promise<Result<Note, NookError>> => {
    const parsed = saveNoteSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { id, bookId, draft } = parsed.data
    const book = await findOwn(books, bookId, personId)
    if (!book.ok) return book
    const earlier = id === null ? null : await findOwn(notes, id, personId)
    if (earlier && !earlier.ok) return earlier
    const note: Note = {
      ...draft,
      id: earlier?.value.id ?? newId(),
      ownerId: personId,
      bookId,
      writtenAt: earlier?.value.writtenAt ?? now().toISOString(),
    }
    await notes.save(note)
    return { ok: true, value: note }
  }
