import { useCallback, useEffect, useState } from 'react'

/**
 * Counts down the rest between sets. It works from an end time rather than counting ticks, so
 * it stays right when the phone sleeps. Buzzes once at the end where the phone allows it.
 */
export const useRestTimer = () => {
  const [endsAt, setEndsAt] = useState<number | null>(null)
  const [remaining, setRemaining] = useState(0)

  useEffect(() => {
    if (endsAt === null) return
    const tick = () => {
      const left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))
      setRemaining(left)
      if (left === 0) {
        setEndsAt(null)
        navigator.vibrate?.(200)
      }
    }
    tick()
    const id = setInterval(tick, 250)
    return () => clearInterval(id)
  }, [endsAt])

  const start = useCallback((seconds: number) => setEndsAt(Date.now() + seconds * 1000), [])
  const stop = useCallback(() => {
    setEndsAt(null)
    setRemaining(0)
  }, [])
  const addTime = useCallback(
    (seconds: number) => setEndsAt((end) => (end === null ? end : end + seconds * 1000)),
    [],
  )

  return { isRunning: endsAt !== null, remaining, start, stop, addTime }
}

export type RestTimer = ReturnType<typeof useRestTimer>
