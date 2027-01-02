'use client'

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ErrorState, LoadingState } from '@/lib/ui/states'
import { toast } from '@/lib/ui/toast'
import { useRefreshOnReturn } from '@/lib/ui/use-refresh-on-return.hook'
import {
  addOwnPhotoAction,
  chooseCoverAction,
  decidePlacesAction,
  editPlaceAction,
  getPinsOverviewAction,
  getStillsAction,
  saveSettingsAction,
} from '../../server/pins.actions'
import {
  createMockPinsContainer,
  type PinsMockStart,
  type PinsOverview,
} from '../../server/pins.container'
import {
  attempt,
  copyFor,
  PinsStoreContext,
  type PinsClient,
  type PinsRun,
  type PinsStoreValue,
} from '../hooks/use-pins-store.hook'

/** Where the data comes from: the real database, or sample data kept in the browser. */
export type PinsStart = 'database' | PinsMockStart

/** The real one: each call is a server action, so the database is only reached from the server. */
const DATABASE_CLIENT: PinsClient = {
  getOverview: () => getPinsOverviewAction(),
  getStills: (placeId) => getStillsAction(placeId),
  decidePlaces: (input) => decidePlacesAction(input),
  editPlace: (input) => editPlaceAction(input),
  chooseCover: (input) => chooseCoverAction(input),
  addOwnPhoto: (input) => addOwnPhotoAction(input),
  saveSettings: (change) => saveSettingsAction(change),
}

/** The same use cases on sample data in the browser; nothing is saved. */
export const createMockPinsClient = (start: PinsMockStart): PinsClient => {
  const app = createMockPinsContainer(start, new Date())
  return {
    ...app,
    getOverview: async () => ({ ok: true, value: await app.getOverview() }),
    getStills: async (placeId) => ({ ok: true, value: await app.getStills(placeId) }),
  }
}

type PinsStoreProps = {
  start: PinsStart
  children: ReactNode
  /** Everything as the layout read it on the server (ADR-0015); null or left out, it loads. */
  initial?: PinsOverview | null
  /** Tests pass a client of their own. */
  client?: PinsClient
}

/**
 * Holds all of Places for every screen and runs the use cases that change it. A change shows at
 * once and is saved behind it; what the other person did is read again on coming back.
 */
export const PinsStore = ({ start, children, initial, client }: PinsStoreProps) => {
  const [app, setApp] = useState(
    () => client ?? (start === 'database' ? DATABASE_CLIENT : createMockPinsClient(start)),
  )
  const [data, setData] = useState<PinsOverview | null>(() =>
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

  const store = useMemo((): PinsStoreValue | null => {
    if (!data) return null
    const run: PinsRun = async (action, { show } = {}) => {
      if (show) setData((current) => current && show(current))
      const result = await track(() => attempt(() => action(app)))
      // What was saved has ids, versions and addresses the screen could not know.
      const hasRead = await readAgain()
      if (result.ok) return { value: result.value }
      toast.error(copyFor(result.error))
      // Offline, nothing can be read: go back to what was there before the change.
      if (show && !hasRead && !navigator.onLine) setData(data)
      return null
    }
    const restart =
      start === 'database'
        ? null
        : (next: PinsMockStart) => {
            setData(null)
            setApp(createMockPinsClient(next))
          }
    return { data, run, app, restart }
  }, [app, data, readAgain, start, track])

  if (loadError && !data) {
    return (
      <ErrorState
        title="Places could not load"
        message={loadError}
        onRetry={() => setLoadError(null)}
      />
    )
  }
  if (!store) return <LoadingState />
  return <PinsStoreContext.Provider value={store}>{children}</PinsStoreContext.Provider>
}
