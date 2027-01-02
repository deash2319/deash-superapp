import type { Result } from '@/lib/result'
import type { RowRepository } from './nook-row.repository'

/**
 * A row of the signed-in person's, before changing it. The other person's rows can be read, so a
 * change to one is refused here in plain words, and again by the database (ADR-0032).
 */
export const findOwn = async <T extends { id: string; ownerId: string }>(
  rows: RowRepository<T>,
  id: string,
  personId: string,
): Promise<Result<T, 'not-found' | 'not-yours'>> => {
  const row = await rows.findById(id)
  if (!row) return { ok: false, error: 'not-found' }
  return row.ownerId === personId ? { ok: true, value: row } : { ok: false, error: 'not-yours' }
}
