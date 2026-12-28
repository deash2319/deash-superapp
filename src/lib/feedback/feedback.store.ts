import type { Result } from '@/lib/result'
import type {
  FeedbackNewNote,
  FeedbackEdit,
  FeedbackError,
  FeedbackNote,
  FeedbackStatusChange,
} from './feedback-note.entity'
import type { FeedbackScope } from './feedback-note.repository'
import type { FeedbackContainer } from './feedback.container'

/** Where the notes come from: the server actions, or the use cases on sample notes. */
export type FeedbackSource = Pick<
  FeedbackContainer,
  'list' | 'add' | 'setStatus' | 'edit' | 'remove' | 'restore'
>

/** What the screens show. `notes` is null until the first read has finished. */
export type FeedbackState = { notes: FeedbackNote[] | null; hasFailed: boolean }

/** A use case's own failures, or 'unreachable' when the database could not be reached. */
export type FeedbackStoreError = FeedbackError | 'unreachable'

type FeedbackStoreOptions = {
  /** Which notes the store holds: one app's, or every app's when no app is given. */
  scope?: FeedbackScope
  /** Runs once before the first read, such as moving notes kept in this browser. */
  beforeFirstLoad?: () => Promise<unknown>
}

/**
 * The household's notes for the screens that show them: every app's for the hub, or one app's
 * for its Settings. Every change runs a use case, then reads the notes again, so both of you
 * see the same list.
 */
export const createFeedbackStore = (
  source: FeedbackSource,
  { scope = {}, beforeFirstLoad }: FeedbackStoreOptions = {},
) => {
  const listeners = new Set<() => void>()
  let state: FeedbackState = { notes: null, hasFailed: false }

  const set = (next: FeedbackState) => {
    state = next
    listeners.forEach((listener) => listener())
  }

  const load = async () => {
    try {
      set({ notes: await source.list(scope), hasFailed: false })
    } catch (error) {
      console.error('feedback: loading failed', error)
      // Notes already on screen stay there; a first read that fails shows a retry.
      set({ notes: state.notes, hasFailed: true })
    }
  }

  const firstLoad = (async () => {
    try {
      await beforeFirstLoad?.()
    } catch (error) {
      console.error('feedback: moving browser notes failed', error)
    }
    await load()
  })()

  const run = async <T>(
    action: (current: FeedbackSource) => Promise<Result<T, FeedbackError>>,
  ): Promise<Result<T, FeedbackStoreError>> => {
    try {
      const result = await action(source)
      await load()
      return result
    } catch (error) {
      console.error('feedback: change failed', error)
      return { ok: false, error: 'unreachable' }
    }
  }

  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    getSnapshot: () => state,
    /** Settles once the first read has finished, for tests. */
    ready: () => firstLoad,
    add: (draft: FeedbackNewNote) => run((current) => current.add(draft)),
    /** Closes a note as done or won't do, with a remark, or opens it again. */
    setStatus: (id: string, change: FeedbackStatusChange) =>
      run((current) => current.setStatus(id, change)),
    edit: (id: string, change: FeedbackEdit) => run((current) => current.edit(id, change)),
    remove: (id: string) => run((current) => current.remove(id)),
    restore: (id: string) => run((current) => current.restore(id)),
    /** Reads the notes again, to pick up ones written on another device. */
    reload: load,
  }
}

export type FeedbackStore = ReturnType<typeof createFeedbackStore>
