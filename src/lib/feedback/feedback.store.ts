import { z } from 'zod'
import { addNote } from './feedback-add-note.use-case'
import { deleteNote } from './feedback-delete-note.use-case'
import {
  feedbackNoteSchema,
  type FeedbackDraft,
  type FeedbackNote,
  type FeedbackStatus,
} from './feedback-note.entity'
import {
  createMemoryFeedbackNoteRepository,
  type FeedbackRow,
} from './feedback-note.memory-repository'
import { restoreNote } from './feedback-restore-note.use-case'
import { setStatus } from './feedback-set-status.use-case'
import { createFeedbackMocks } from './feedback.mocks'

/** Versioned, so a later shape can ignore notes saved in an older one. */
export const FEEDBACK_STORAGE_KEY = 'deash-superapp:feedback:v1'

const rowsSchema = z.array(z.object({ note: feedbackNoteSchema, isDeleted: z.boolean() }))

/** What the browser store starts from: the sample notes, or nothing. */
export type FeedbackStart = 'sample' | 'empty'

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>

type FeedbackStoreOptions = {
  storage: KeyValueStorage
  now?: () => Date
  newId?: () => string
}

const readRows = (storage: KeyValueStorage, now: Date): FeedbackRow[] => {
  const saved = storage.getItem(FEEDBACK_STORAGE_KEY)
  if (saved === null) return createFeedbackMocks(now)
  try {
    const parsed = rowsSchema.safeParse(JSON.parse(saved))
    return parsed.success ? parsed.data : []
  } catch {
    return []
  }
}

// TODO(shell): keep notes in core.feedback instead of the browser — #24
/**
 * Feedback notes kept in this browser, so a note written in any app shows on the hub.
 * The use cases run on a memory repository that saves every change to `storage`.
 */
export const createFeedbackStore = ({
  storage,
  now = () => new Date(),
  newId = () => crypto.randomUUID(),
}: FeedbackStoreOptions) => {
  const listeners = new Set<() => void>()
  let notesSnapshot: FeedbackNote[] | null = null

  const save = (rows: FeedbackRow[]) => storage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(rows))
  const build = (rows: FeedbackRow[]) => {
    const notes = createMemoryFeedbackNoteRepository({ seed: rows, onChange: save })
    return {
      notes,
      add: addNote({ notes, newId, now }),
      setStatus: setStatus({ notes, now }),
      remove: deleteNote({ notes }),
      restore: restoreNote({ notes }),
    }
  }
  let app = build(readRows(storage, now()))

  const refresh = async () => {
    notesSnapshot = await app.notes.list()
    listeners.forEach((listener) => listener())
  }
  const run = async <T>(action: (current: typeof app) => Promise<T>) => {
    const result = await action(app)
    await refresh()
    return result
  }
  void refresh()

  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    /** Every live note, or null until the first read has finished. */
    getSnapshot: () => notesSnapshot,
    add: (draft: FeedbackDraft) => run((current) => current.add(draft)),
    setStatus: (id: string, status: FeedbackStatus) =>
      run((current) => current.setStatus(id, status)),
    remove: (id: string) => run((current) => current.remove(id)),
    restore: (id: string) => run((current) => current.restore(id)),
    /** Mock phase only: starts again from the sample notes or from nothing. */
    restart: (start: FeedbackStart) => {
      const rows = start === 'sample' ? createFeedbackMocks(now()) : []
      save(rows)
      app = build(rows)
      return refresh()
    },
    /** Picks up notes saved by another tab or another installed app. */
    reload: () => {
      app = build(readRows(storage, now()))
      return refresh()
    },
  }
}

export type FeedbackStore = ReturnType<typeof createFeedbackStore>
