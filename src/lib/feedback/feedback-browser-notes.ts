import { z } from 'zod'
import type { Result } from '@/lib/result'
import { feedbackNoteSchema, type FeedbackError, type FeedbackNote } from './feedback-note.entity'

/** Where notes were kept in the browser before they moved to `core.feedback` (#24). */
export const FEEDBACK_STORAGE_KEY = 'deash-superapp:feedback:v1'

const rowSchema = z.object({ note: feedbackNoteSchema, isDeleted: z.boolean() })
const idSchema = z.uuid()

type BrowserStorage = Pick<Storage, 'getItem' | 'removeItem'>

type ImportNotes = (notes: FeedbackNote[]) => Promise<Result<number, FeedbackError>>

/**
 * The notes this browser kept that are worth moving, or null when it kept none. Deleted notes
 * and the sample notes (their ids are not real ids) are left behind; a row that can't be read
 * is skipped rather than stopping the rest.
 */
export const readBrowserNotes = (storage: BrowserStorage): FeedbackNote[] | null => {
  const saved = storage.getItem(FEEDBACK_STORAGE_KEY)
  if (saved === null) return null
  let rows: unknown
  try {
    rows = JSON.parse(saved)
  } catch {
    return null
  }
  if (!Array.isArray(rows)) return null
  return rows.flatMap((row) => {
    const parsed = rowSchema.safeParse(row)
    if (!parsed.success || parsed.data.isDeleted) return []
    return idSchema.safeParse(parsed.data.note.id).success ? [parsed.data.note] : []
  })
}

/**
 * Moves notes written before #24 from this browser into the database, then forgets them here.
 * If the move fails they stay in the browser and are tried again on the next visit; moving the
 * same note twice adds it once.
 * @returns how many notes were added
 */
export const moveBrowserNotes = async (storage: BrowserStorage, importNotes: ImportNotes) => {
  const notes = readBrowserNotes(storage)
  if (notes === null) return 0
  if (notes.length > 0) {
    const result = await importNotes(notes)
    if (!result.ok) return 0
    storage.removeItem(FEEDBACK_STORAGE_KEY)
    return result.value
  }
  storage.removeItem(FEEDBACK_STORAGE_KEY)
  return 0
}
