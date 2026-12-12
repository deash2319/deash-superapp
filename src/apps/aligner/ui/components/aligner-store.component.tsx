'use client'

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { LoadingState } from '@/lib/ui/states'
import { toast } from '@/lib/ui/toast'
import type { AlignerError } from '../../domain/aligner.constants'
import {
  createMockAlignerContainer,
  type AlignerMockStart,
  type AlignerOverview,
} from '../../server/aligner.container'
import { readNow } from '../hooks/use-aligner-now.hook'
import { AlignerStoreContext, type AlignerRun } from '../hooks/use-aligner-store.hook'

const ERROR_COPY: Record<AlignerError, string> = {
  'no-treatment': 'Set up your treatment first.',
  'already-started': 'Your treatment is already set up.',
  'not-found': 'That entry is gone. Try again.',
  'invalid-input': 'Something in that entry does not look right.',
}

type AlignerStoreProps = { start: AlignerMockStart; children: ReactNode }

/** Holds the app's data for every screen and runs the use cases that change it. */
export const AlignerStore = ({ start, children }: AlignerStoreProps) => {
  const [app, setApp] = useState(() => createMockAlignerContainer(start, readNow()))
  const [data, setData] = useState<AlignerOverview | null>(null)

  useEffect(() => {
    let isCurrent = true
    void app.getOverview().then((overview) => {
      if (isCurrent) setData(overview)
    })
    return () => {
      isCurrent = false
    }
  }, [app])

  const store = useMemo(() => {
    if (!data) return null
    const run: AlignerRun = async (action, success) => {
      const result = await action(app)
      if (!result.ok) {
        toast.error(ERROR_COPY[result.error])
        return false
      }
      setData(await app.getOverview())
      if (success) toast(success)
      return true
    }
    const restart = (next: AlignerMockStart) => setApp(createMockAlignerContainer(next, readNow()))
    return { data, run, restart }
  }, [app, data])

  if (!store) return <LoadingState />
  return <AlignerStoreContext.Provider value={store}>{children}</AlignerStoreContext.Provider>
}
