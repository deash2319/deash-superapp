import { useCallback, useEffect, useRef } from 'react'

/** Coming back fires several events at once, and people switch apps often. */
const MIN_GAP_MS = 15_000

type RefreshOptions<T> = {
  /** Reads what is saved; null when there is nothing to show, such as signed out. Keep it stable. */
  read: () => Promise<T | null>
  /** Puts what was read on the screen. Keep it stable. */
  show: (latest: T) => void
  /** Also read this often while the page is shown; left out, only on return. */
  everyMs?: number
}

/**
 * Keeps data that two people share fresh in an app left open: reads it again when the page is
 * shown again, when the connection is back, and when the browser brings the page back whole.
 * It never replaces a newer change made here, and a failed read says nothing and changes nothing.
 *
 * @returns `track`, to run every save through, so a read cannot undo it on the screen; and
 * `readAgain`, to show what was kept after a save that failed. It answers whether it could.
 * @example
 * const { track, readAgain } = useRefreshOnReturn({ read, show })
 * void track(() => save(change)).catch(readAgain)
 */
export const useRefreshOnReturn = <T>({ read, show, everyMs }: RefreshOptions<T>) => {
  const readAt = useRef(0)
  const latestRead = useRef(0)
  const changes = useRef(0)
  const saving = useRef(0)
  const mustRead = useRef(false)

  /** True once an answer is on the screen; false when there was none, or it was not used. */
  const readNow = useCallback(async (): Promise<boolean> => {
    // Goes round again only after a failed save: what is on the screen then has to be replaced, so
    // an answer overtaken by a newer change is read afresh. `track` picks it up if a save runs.
    while (saving.current === 0) {
      readAt.current = Date.now()
      latestRead.current += 1
      const thisRead = latestRead.current
      const changesBefore = changes.current
      const latest = await read().catch(() => null)
      // A later read brings newer data, so this answer is not needed.
      if (thisRead !== latestRead.current) return false
      if (changesBefore === changes.current) {
        mustRead.current = false
        if (latest === null) return false
        show(latest)
        return true
      }
      if (!mustRead.current) return false
    }
    return false
  }, [read, show])

  const track = useCallback(
    async <R>(save: () => Promise<R>): Promise<R> => {
      changes.current += 1
      saving.current += 1
      try {
        return await save()
      } finally {
        saving.current -= 1
        if (mustRead.current) void readNow()
      }
    },
    [readNow],
  )

  const readAgain = useCallback(() => {
    mustRead.current = true
    return readNow()
  }, [readNow])

  useEffect(() => {
    // The page came with its own data, so the first read can wait as long as any other.
    readAt.current = Date.now()
  }, [])

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== 'visible' || !navigator.onLine) return
      if (saving.current > 0 || Date.now() - readAt.current < MIN_GAP_MS) return
      void readNow()
    }
    const refreshIfKept = (event: PageTransitionEvent) => {
      if (event.persisted) refresh()
    }
    const timer = everyMs === undefined ? undefined : setInterval(refresh, everyMs)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('online', refresh)
    window.addEventListener('pageshow', refreshIfKept)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('online', refresh)
      window.removeEventListener('pageshow', refreshIfKept)
    }
  }, [readNow, everyMs])

  return { track, readAgain }
}
