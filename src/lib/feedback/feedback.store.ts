import type { Result } from '@/lib/result'
import type {
  FeedbackDraft,
  FeedbackError,
  FeedbackNote,
  FeedbackStatus,
} from './feedback-note.entity'
import type { FeedbackContainer } from './feedback.container'

/** Where the notes come from: the server actions, or the use cases on sample notes. */
export type FeedbackSource = Pick<
  FeedbackContainer,
  'list' | 'add' | 'setStatus' | 'remove' | 'restore'
>

/** What the screens show. `notes` is null until the first read has finished. */
export type FeedbackState = { notes: FeedbackNote[] | null; hasFailed: boolean }

/** A use case's own failures, or 'unreachable' when the database could not be reached. */
export type FeedbackStoreError = FeedbackError | 'unreachable'

type FeedbackStoreOptions = {
  /** Runs once before the first read, such as moving notes kept in this browser. */
  beforeFirstLoad?: () => Promise<unknown>
}

/**
 * The household's notes for every screen on the page: the hub list and each app's Settings.
 * Every change runs a use case, then reads the notes again, so both of you see the same list.
 */
export const createFeedbackStore = (
  source: FeedbackSource,
  { beforeFirstLoad }: FeedbackStoreOptions = {},
) => {
  const listeners = new Set<() => void>()
  let state: FeedbackState = { notes: null, hasFailed: false }

  const set = (next: FeedbackState) => {
    state = next
    listeners.forEach((listener) => listener())
  }

  const load = async () => {
    try {
      set({ notes: await source.list(), hasFailed: false })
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
    add: (draft: FeedbackDraft) => run((current) => current.add(draft)),
    setStatus: (id: string, status: FeedbackStatus) =>
      run((current) => current.setStatus(id, status)),
    remove: (id: string) => run((current) => current.remove(id)),
    restore: (id: string) => run((current) => current.restore(id)),
    /** Reads the notes again, to pick up ones written on another device. */
    reload: load,
  }
}

export type FeedbackStore = ReturnType<typeof createFeedbackStore>
