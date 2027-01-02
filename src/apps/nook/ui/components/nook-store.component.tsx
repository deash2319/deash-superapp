'use client'

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ErrorState, LoadingState } from '@/lib/ui/states'
import { toast } from '@/lib/ui/toast'
import { useRefreshOnReturn } from '@/lib/ui/use-refresh-on-return.hook'
import {
  copyBookAction,
  findCoversAction,
  finishBookAction,
  getNookOverviewAction,
  loadCoverAction,
  moveBookAction,
  removeAction,
  restoreAction,
  saveBookAction,
  saveGoalAction,
  saveListAction,
  saveNoteAction,
  searchBooksAction,
  setBookListsAction,
  setProgressAction,
} from '../../server/nook.actions'
import {
  createMockLookup,
  createMockNookContainer,
  type NookMockStart,
  type NookOverview,
} from '../../server/nook.container'
import {
  attempt,
  copyFor,
  NookStoreContext,
  type NookClient,
  type NookRun,
  type NookStoreValue,
} from '../hooks/use-nook-store.hook'

/** Where the data comes from: the real database, or sample data kept in the browser. */
export type NookStart = 'database' | NookMockStart

/** The real one: each call is a server action, so the database is only reached from the server. */
const DATABASE_CLIENT: NookClient = {
  getOverview: () => getNookOverviewAction(),
  saveBook: (input) => saveBookAction(input),
  copyBook: (bookId) => copyBookAction(bookId),
  setProgress: (input) => setProgressAction(input),
  moveBook: (input) => moveBookAction(input),
  finishBook: (input) => finishBookAction(input),
  saveNote: (input) => saveNoteAction(input),
  saveList: (input) => saveListAction(input),
  setBookLists: (input) => setBookListsAction(input),
  saveGoal: (input) => saveGoalAction(input),
  remove: (kind, id) => removeAction(kind, id),
  restore: (kind, id) => restoreAction(kind, id),
  searchBooks: (words) => searchBooksAction(words),
  findCovers: (book) => findCoversAction(book),
  loadCover: (url) => loadCoverAction(url),
}

/** The same use cases on sample data in the browser; nothing is saved. */
export const createMockNookClient = (start: NookMockStart): NookClient => {
  const app = createMockNookContainer(start, new Date())
  return {
    ...app,
    ...createMockLookup(),
    getOverview: async () => ({ ok: true, value: await app.getOverview() }),
  }
}

const clientFor = (start: NookStart) =>
  start === 'database' ? DATABASE_CLIENT : createMockNookClient(start)

type NookStoreProps = {
  start: NookStart
  children: ReactNode
  /** Both libraries as the layout read them on the server (ADR-0015); null or left out, it loads. */
  initial?: NookOverview | null
  /** Tests pass a client of their own. */
  client?: NookClient
}

/**
 * Holds both libraries for every screen and runs the use cases that change yours. A change shows
 * at once and is saved behind it; the other person's reading is read again on coming back.
 */
export const NookStore = ({ start, children, initial, client }: NookStoreProps) => {
  const [app, setApp] = useState(() => client ?? clientFor(start))
  const [data, setData] = useState<NookOverview | null>(() =>
    start === 'database' ? (initial ?? null) : null,
  )
  const [loadError, setLoadError] = useState<string | null>(null)

  const read = useCallback(async () => {
    const result = await attempt(app.getOverview)
    return result.ok ? result.value : null
  }, [app])
  const { track, readAgain } = useRefreshOnReturn({ read, show: setData })

  const isLoaded = data !== null
  useEffect(() => {
    if (isLoaded || loadError) return
    let isCurrent = true
    void attempt(app.getOverview).then((result) => {
      if (!isCurrent) return
      if (result.ok) setData(result.value)
      else setLoadError(copyFor(result.error))
    })
    return () => {
      isCurrent = false
    }
  }, [app, isLoaded, loadError])

  const store = useMemo((): NookStoreValue | null => {
    if (!data) return null
    const run: NookRun = async (action, { show, success } = {}) => {
      if (show) setData((current) => current && show(current))
      const result = await track(() => attempt(() => action(app)))
      if (!result.ok) {
        toast.error(copyFor(result.error))
        // Offline, nothing can be read: go back to what was there before the change.
        if (show && !(await readAgain()) && !navigator.onLine) setData(data)
        return null
      }
      // What was saved has ids, dates and cover addresses the screen could not know.
      await readAgain()
      if (success) toast(success)
      return { value: result.value }
    }
    const restart =
      start === 'database'
        ? null
        : (next: NookMockStart) => {
            setData(null)
            setApp(createMockNookClient(next))
          }
    return { data, run, app, restart }
  }, [app, data, readAgain, start, track])

  if (loadError && !data) {
    return (
      <ErrorState
        title="Nook could not load"
        message={loadError}
        onRetry={() => setLoadError(null)}
      />
    )
  }
  if (!store) return <LoadingState />
  return <NookStoreContext.Provider value={store}>{children}</NookStoreContext.Provider>
}
