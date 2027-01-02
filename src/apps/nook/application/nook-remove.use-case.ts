import type { Result } from '@/lib/result'
import type { NookError } from '../domain/nook.constants'
import { findOwn } from './nook-find-own'
import type { NookRepositories } from './nook-repositories.repository'

/** What can be taken away, each with Undo. */
export const REMOVABLE = ['books', 'notes', 'lists'] as const
export type Removable = (typeof REMOVABLE)[number]

type RemoveDeps = Pick<NookRepositories, Removable> & { personId: string }

/**
 * Takes away a book, note or list of the signed-in person's: it is only marked deleted (ADR-0003).
 * A book's notes and rating stay with it unseen, so Undo brings everything back.
 */
export const remove =
  ({ personId, ...rows }: RemoveDeps) =>
  async (kind: Removable, id: string): Promise<Result<void, NookError>> => {
    const own =
      kind === 'books'
        ? await findOwn(rows.books, id, personId)
        : kind === 'notes'
          ? await findOwn(rows.notes, id, personId)
          : await findOwn(rows.lists, id, personId)
    if (!own.ok) return own
    await rows[kind].softDelete(id)
    return { ok: true, value: undefined }
  }

/** Puts back what was taken away. The database refuses anyone else's row, which reads as not found. */
export const restore =
  (rows: Pick<NookRepositories, Removable>) =>
  async (kind: Removable, id: string): Promise<Result<void, NookError>> =>
    (await rows[kind].restore(id))
      ? { ok: true, value: undefined }
      : { ok: false, error: 'not-found' }
