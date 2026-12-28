import { useCallback, useEffect, useState } from 'react'

type Rest = { startedAt: number; seconds: number }

/**
 * Counts down the rest between sets. It works from the time the rest started rather than counting
 * ticks, so it stays right when the phone sleeps, and its length can be changed while it runs
 * (the preset chips). Buzzes once at the end where the phone allows it.
 */
export const useRestTimer = () => {
  const [rest, setRest] = useState<Rest | null>(null)
  const [remaining, setRemaining] = useState(0)

  useEffect(() => {
    if (rest === null) return
    const endsAt = rest.startedAt + rest.seconds * 1000
    const tick = () => {
      const left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))
      setRemaining(left)
      if (left === 0) {
        setRest(null)
        navigator.vibrate?.(200)
      }
    }
    tick()
    const id = setInterval(tick, 250)
    return () => clearInterval(id)
  }, [rest])

  const start = useCallback((seconds: number) => setRest({ startedAt: Date.now(), seconds }), [])
  const stop = useCallback(() => {
    setRest(null)
    setRemaining(0)
  }, [])
  /** Changes how long the running rest is, counted from when it started. */
  const setLength = useCallback(
    (seconds: number) => setRest((current) => (current ? { ...current, seconds } : current)),
    [],
  )
  /** Seconds left of the running rest if its length were `seconds`, for the alert. */
  const leftIf = useCallback(
    (seconds: number) =>
      rest ? Math.max(0, Math.ceil((rest.startedAt + seconds * 1000 - Date.now()) / 1000)) : 0,
    [rest],
  )

  return {
    isRunning: rest !== null,
    remaining,
    length: rest?.seconds ?? 0,
    start,
    stop,
    setLength,
    leftIf,
  }
}

export type RestTimer = ReturnType<typeof useRestTimer>
