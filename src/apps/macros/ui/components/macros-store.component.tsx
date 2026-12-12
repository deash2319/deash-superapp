'use client'

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { LoadingState } from '@/lib/ui/states'
import { toast } from '@/lib/ui/toast'
import { addDaysToKey } from '../../domain/macros-day.entity'
import {
  createMockMacrosContainer,
  type MacrosMockStart,
  type MacrosOverview,
} from '../../server/macros.container'
import { readToday } from '../hooks/use-macros-now.hook'
import {
  MACROS_ERROR_COPY,
  MacrosStoreContext,
  type MacrosRun,
} from '../hooks/use-macros-store.hook'

/** How far back the screens can look; the Supabase version will load older days on demand. */
export const DAYS_LOADED = 60

const since = () => addDaysToKey(readToday(), -(DAYS_LOADED - 1))

type MacrosStoreProps = { start: MacrosMockStart; children: ReactNode }

/** Holds the app's data for every screen and runs the use cases that change it. */
export const MacrosStore = ({ start, children }: MacrosStoreProps) => {
  const [app, setApp] = useState(() => createMockMacrosContainer(start, new Date()))
  const [data, setData] = useState<MacrosOverview | null>(null)

  useEffect(() => {
    let isCurrent = true
    void app.getOverview(since()).then((overview) => {
      if (isCurrent) setData(overview)
    })
    return () => {
      isCurrent = false
    }
  }, [app])

  const store = useMemo(() => {
    if (!data) return null
    const run: MacrosRun = async (action, success) => {
      const result = await action(app)
      if (!result.ok) {
        toast.error(MACROS_ERROR_COPY[result.error])
        return false
      }
      setData(await app.getOverview(since()))
      if (success) toast(success)
      return true
    }
    const restart = (next: MacrosMockStart) => setApp(createMockMacrosContainer(next, new Date()))
    return { data, run, restart }
  }, [app, data])

  if (!store) return <LoadingState />
  return <MacrosStoreContext.Provider value={store}>{children}</MacrosStoreContext.Provider>
}
