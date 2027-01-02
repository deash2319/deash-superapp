'use client'

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Result } from '@/lib/result'
import { ErrorState, LoadingState } from '@/lib/ui/states'
import { toast } from '@/lib/ui/toast'
import { MACROS_DAYS_LOADED, type MacrosError } from '../../domain/macros.constants'
import { addDaysToKey } from '../../domain/macros-day.entity'
import {
  deleteFoodEntryAction,
  getMacrosOverviewAction,
  markDayAction,
  restoreFoodEntryAction,
  saveFoodEntryAction,
  saveTargetsAction,
} from '../../server/macros.actions'
import {
  createMockMacrosContainer,
  type MacrosMockStart,
  type MacrosOverview,
} from '../../server/macros.container'
import { readToday } from '../hooks/use-macros-now.hook'
import {
  MACROS_ERROR_COPY,
  MACROS_UNEXPECTED_COPY,
  MacrosStoreContext,
  type MacrosClient,
  type MacrosRun,
} from '../hooks/use-macros-store.hook'

/** How far back the screens can look. */
export const DAYS_LOADED = MACROS_DAYS_LOADED

const since = (days: number) => addDaysToKey(readToday(), -(days - 1))

/** Where the data comes from: the real database, or sample data kept in the browser. */
export type MacrosStart = 'database' | MacrosMockStart

/** The real one: each call is a server action, so the database is only reached from the server. */
const DATABASE_CLIENT: MacrosClient = {
  getOverview: (from) => getMacrosOverviewAction(from),
  saveFoodEntry: (input) => saveFoodEntryAction(input),
  deleteFoodEntry: (id) => deleteFoodEntryAction(id),
  restoreFoodEntry: (id) => restoreFoodEntryAction(id),
  markDay: (input) => markDayAction(input),
  saveTargets: (input) => saveTargetsAction(input),
}

/** The same use cases on sample data in the browser; nothing is saved. */
export const createMockMacrosClient = (start: MacrosMockStart): MacrosClient => {
  const app = createMockMacrosContainer(start, new Date())
  return { ...app, getOverview: async (from) => ({ ok: true, value: await app.getOverview(from) }) }
}

const clientFor = (start: MacrosStart) =>
  start === 'database' ? DATABASE_CLIENT : createMockMacrosClient(start)

/** A dropped connection or a database error rejects instead of returning a Result. */
const attempt = async <T,>(
  call: () => Promise<Result<T, MacrosError>>,
): Promise<Result<T, MacrosError | 'unexpected'>> => {
  try {
    return await call()
  } catch (error) {
    console.error('macros request failed', error)
    return { ok: false, error: 'unexpected' }
  }
}

const copyFor = (error: MacrosError | 'unexpected') =>
  error === 'unexpected' ? MACROS_UNEXPECTED_COPY : MACROS_ERROR_COPY[error]

type MacrosStoreProps = {
  start: MacrosStart
  children: ReactNode
  /**
   * The first screen as the layout read it on the server (ADR-0015), with `start="database"`.
   * Given: the store opens on it with no load from the browser. Null or left out: it loads.
   */
  initial?: MacrosOverview | null
  /** How many days back to load; more are read when it grows, with what is there kept on screen. */
  days?: number
}

/** Holds the app's data for every screen and runs the use cases that change it. */
export const MacrosStore = ({ start, children, initial, days = DAYS_LOADED }: MacrosStoreProps) => {
  const [app, setApp] = useState(() => clientFor(start))
  // Only the database reads on the server, and only its first value counts.
  const [served] = useState(() => (start === 'database' ? (initial ?? null) : null))
  const [data, setData] = useState<MacrosOverview | null>(served)
  const [loadError, setLoadError] = useState<string | null>(null)
  // Bumped by "Try again", so the same client loads once more.
  const [tries, setTries] = useState(0)

  const load = useCallback(
    async (client: MacrosClient) => {
      const result = await attempt(() => client.getOverview(since(days)))
      if (!result.ok) return { error: copyFor(result.error) }
      return { data: result.value }
    },
    [days],
  )

  useEffect(() => {
    // The server already read the first screen; "Try again" (tries > 0) always reads again.
    if (served && tries === 0 && days === DAYS_LOADED) return
    let isCurrent = true
    void load(app).then((loaded) => {
      if (!isCurrent) return
      setLoadError(loaded.error ?? null)
      if (loaded.data) setData(loaded.data)
    })
    return () => {
      isCurrent = false
    }
  }, [app, days, load, served, tries])

  const store = useMemo(() => {
    if (!data) return null
    const run: MacrosRun = async (action, success) => {
      const result = await attempt(() => action(app))
      if (!result.ok) {
        toast.error(copyFor(result.error))
        return false
      }
      const loaded = await load(app)
      if (loaded.data) setData(loaded.data)
      if (success) toast(success)
      return true
    }
    const restart =
      start === 'database' ? null : (next: MacrosMockStart) => setApp(createMockMacrosClient(next))
    return { data, run, restart }
  }, [app, data, load, start])

  if (loadError && !data) {
    return (
      <ErrorState
        title="Macros could not load"
        message={loadError}
        onRetry={() => {
          setLoadError(null)
          setTries(tries + 1)
        }}
      />
    )
  }
  if (!store) return <LoadingState />
  return <MacrosStoreContext.Provider value={store}>{children}</MacrosStoreContext.Provider>
}
