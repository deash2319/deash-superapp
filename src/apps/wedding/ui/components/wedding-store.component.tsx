'use client'

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Result } from '@/lib/result'
import { ErrorState, LoadingState } from '@/lib/ui/states'
import { toast } from '@/lib/ui/toast'
import type { WeddingError } from '../../domain/wedding.constants'
import { toDateKey } from '../../domain/wedding-day.entity'
import {
  addGuestsAction,
  deleteCategoryAction,
  deleteExpenseAction,
  deleteInviteAction,
  deleteTableAction,
  deleteTodoAction,
  deleteVendorAction,
  getWeddingOverviewAction,
  mergeGuestsAction,
  renameGuestAction,
  saveCategoryAction,
  setDinnerPlanAction,
  setGuestAnswerAction,
  setGuestSideAction,
  setWaitlistOrderAction,
  tagGuestsAction,
  saveExpenseAction,
  saveInviteAction,
  saveSettingsAction,
  saveTableAction,
  saveTodoAction,
  saveVendorAction,
  seatGuestAction,
  setTodoDoneAction,
} from '../../server/wedding.actions'
import {
  createMockWeddingContainer,
  type WeddingMockStart,
  type WeddingOverview,
} from '../../server/wedding.container'
import {
  WEDDING_ERROR_COPY,
  WEDDING_UNEXPECTED_COPY,
  WeddingStoreContext,
  type WeddingClient,
  type WeddingRun,
} from '../hooks/use-wedding-store.hook'

/** Where the data comes from: the real database, or sample data kept in the browser. */
export type WeddingStart = 'database' | WeddingMockStart

/** The real one: each call is a server action, so the database is only reached from the server. */
const DATABASE_CLIENT: WeddingClient = {
  getOverview: () => getWeddingOverviewAction(),
  saveSettings: (settings) => saveSettingsAction(settings),
  saveInvite: (input) => saveInviteAction(input),
  deleteInvite: (id) => deleteInviteAction(id),
  setDinnerPlan: (input) => setDinnerPlanAction(input),
  setGuestAnswer: (input) => setGuestAnswerAction(input),
  setWaitlistOrder: (input) => setWaitlistOrderAction(input),
  setGuestSide: (input) => setGuestSideAction(input),
  renameGuest: (input) => renameGuestAction(input),
  mergeGuests: (input) => mergeGuestsAction(input),
  addGuests: (input) => addGuestsAction(input),
  saveCategory: (input) => saveCategoryAction(input),
  deleteCategory: (id) => deleteCategoryAction(id),
  tagGuests: (input) => tagGuestsAction(input),
  seatGuest: (input) => seatGuestAction(input),
  saveTable: (input) => saveTableAction(input),
  deleteTable: (id) => deleteTableAction(id),
  saveVendor: (input) => saveVendorAction(input),
  deleteVendor: (id) => deleteVendorAction(id),
  saveExpense: (input) => saveExpenseAction(input),
  deleteExpense: (id) => deleteExpenseAction(id),
  saveTodo: (input) => saveTodoAction(input),
  setTodoDone: (input) => setTodoDoneAction(input),
  deleteTodo: (id) => deleteTodoAction(id),
}

/** The use cases on sample data in the browser; nothing is saved. */
export const createMockWeddingClient = (start: WeddingMockStart): WeddingClient => {
  const app = createMockWeddingContainer(start, new Date())
  return { ...app, getOverview: async () => ({ ok: true, value: await app.getOverview() }) }
}

const clientFor = (start: WeddingStart) =>
  start === 'database' ? DATABASE_CLIENT : createMockWeddingClient(start)

/** A dropped connection or a database error rejects instead of returning a Result. */
const attempt = async <T,>(
  call: () => Promise<Result<T, WeddingError>>,
): Promise<Result<T, WeddingError | 'unexpected'>> => {
  try {
    return await call()
  } catch (error) {
    console.error('wedding request failed', error)
    return { ok: false, error: 'unexpected' }
  }
}

const copyFor = (error: WeddingError | 'unexpected') =>
  error === 'unexpected' ? WEDDING_UNEXPECTED_COPY : WEDDING_ERROR_COPY[error]

type WeddingStoreProps = {
  start: WeddingStart
  children: ReactNode
  /**
   * The planner as the layout read it on the server (ADR-0015), with `start="database"`.
   * Given: the store opens on it with no load from the browser. Null or left out: it loads.
   */
  initial?: WeddingOverview | null
}

/** Holds the planner for every screen and runs the use cases that change it. */
export const WeddingStore = ({ start, children, initial }: WeddingStoreProps) => {
  const [app, setApp] = useState(() => clientFor(start))
  // Only the database reads on the server, and only its first value counts.
  const [served] = useState(() => (start === 'database' ? (initial ?? null) : null))
  const [data, setData] = useState<WeddingOverview | null>(served)
  const [today, setToday] = useState(() => toDateKey(new Date()))
  const [loadError, setLoadError] = useState<string | null>(null)
  // Bumped by "Try again", so the same client loads once more.
  const [tries, setTries] = useState(0)

  const load = useCallback(async (client: WeddingClient) => {
    const result = await attempt(() => client.getOverview())
    if (!result.ok) return { error: copyFor(result.error) }
    return { data: result.value }
  }, [])

  useEffect(() => {
    // The server already read the planner; "Try again" (tries > 0) always reads again.
    if (served && tries === 0) return
    let isCurrent = true
    void load(app).then((loaded) => {
      if (!isCurrent) return
      setLoadError(loaded.error ?? null)
      setToday(toDateKey(new Date()))
      if (loaded.data) setData(loaded.data)
    })
    return () => {
      isCurrent = false
    }
  }, [app, load, served, tries])

  const store = useMemo(() => {
    if (!data) return null
    const run: WeddingRun = async (action, success) => {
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
      start === 'database'
        ? null
        : (next: WeddingMockStart) => setApp(createMockWeddingClient(next))
    return { data, today, run, restart }
  }, [app, data, load, start, today])

  if (loadError && !data) {
    return (
      <ErrorState
        title="The planner could not load"
        message={loadError}
        onRetry={() => {
          setLoadError(null)
          setTries(tries + 1)
        }}
      />
    )
  }
  if (!store) return <LoadingState />
  return <WeddingStoreContext.Provider value={store}>{children}</WeddingStoreContext.Provider>
}
