import type { Result } from '@/lib/result'
import type { WeddingError } from '../domain/wedding.constants'
import {
  guestsAt,
  guestsToUnseat,
  tableDraftSchema,
  type Table,
  type TableDraft,
} from '../domain/wedding-table.entity'
import { nextPosition } from '../domain/wedding-todo.entity'
import type { NewId } from './wedding.ports'
import type { WeddingRepositories } from './wedding-repositories.repository'

type TableDeps = Pick<WeddingRepositories, 'tables' | 'guests'> & { newId: NewId }

export type TableInput = { id: string | null; draft: TableDraft }

/**
 * Adds a table at the end, or renames one and changes its seats. Lowering the seats moves the
 * most recently seated guests back to "Not seated yet" (ADR-0011).
 */
export const saveTable =
  ({ tables, guests, newId }: TableDeps) =>
  async ({ id, draft }: TableInput): Promise<Result<Table, WeddingError>> => {
    const parsed = tableDraftSchema.safeParse(draft)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const existing = id ? await tables.findById(id) : null
    if (id && !existing) return { ok: false, error: 'not-found' }

    const table: Table = {
      ...parsed.data,
      id: existing?.id ?? newId(),
      position: existing?.position ?? nextPosition(await tables.list()),
    }
    if (existing) {
      const removed = guestsToUnseat(table.id, table.seats, await guests.list())
      await Promise.all(
        removed.map((guest) => guests.save({ ...guest, tableId: null, seatedAt: null })),
      )
    }
    await tables.save(table)
    return { ok: true, value: table }
  }

/** Removes a table; everyone at it goes back to "Not seated yet". */
export const deleteTable =
  ({ tables, guests }: Omit<TableDeps, 'newId'>) =>
  async (id: string): Promise<Result<void, WeddingError>> => {
    if (!(await tables.findById(id))) return { ok: false, error: 'not-found' }
    const seated = guestsAt(id, await guests.list())
    await Promise.all(
      seated.map((guest) => guests.save({ ...guest, tableId: null, seatedAt: null })),
    )
    await tables.softDelete(id)
    return { ok: true, value: undefined }
  }
